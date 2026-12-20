//go:build linux

package ironproxy

import (
	"bufio"
	"bytes"
	"context"
	"crypto/tls"
	"crypto/x509"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"golang.org/x/net/http2"
	"golang.org/x/net/http2/hpack"
)

// The pinned iron checks the effective request authority against the TLS SNI
// and the CONNECT destination before matching or forwarding the request. The
// effective authority can come from the HTTP/1 Host header, an absolute-form
// target or HTTP/2 :authority. Check that the key only reaches the host iron
// both matched and dialled, and that mismatched authorities are refused.
func TestRealIronKeyReachesOnlyItsOwnHost(t *testing.T) {
	const searchKey, openaiKey = "SEARCH-REAL-KEY-0123456789", "sk-OPENAI-REAL-KEY-0123456789"
	n := newInternetWithReply(t, func(w http.ResponseWriter, r *http.Request) {
		// The provider redirects to another host, as a hostile or
		// compromised provider endpoint could; clients may follow.
		if r.URL.Path == "/redirect" {
			http.Redirect(w, r, "https://other.example/landed", http.StatusTemporaryRedirect)
			return
		}
		w.Write([]byte(`{}`))
	})
	_, store, run := startIron(t, n)
	ctx := context.Background()
	alice, err := store.Token(ctx, subjAlice)
	must(t, err)
	openai, _ := ModelService("openai")
	must(t, store.SetOwn(ctx, subjAlice, Search, searchKey))
	must(t, store.SetOwn(ctx, subjAlice, openai, openaiKey))
	tunnel := ironTunnel(t, run)

	type outcome int
	const (
		refused  outcome = iota // nothing reached any server
		swapped                 // the provider received its key
		verbatim                // some server received the token unswapped
	)
	names := map[outcome]string{refused: "refused", swapped: "swapped at the provider", verbatim: "delivered without a swap"}
	type probe struct {
		svc                 Service
		connect, sni        string
		h2                  bool
		target, host, authz string // authz: the :authority pseudo-header (h2)
		want                outcome
		wantStatus          int // nonzero requires an HTTP rejection before any upstream dial
	}
	const brave, other = SearchHost, "other.example"
	probes := map[string]probe{
		// Positive controls: a consistent request swaps; another host does not.
		"consistent":                           {svc: Search, connect: brave, sni: brave, target: "/x", host: brave, want: swapped},
		"consistent, other host":               {svc: Search, connect: other, sni: other, target: "/x", host: other, want: verbatim},
		"consistent h2":                        {svc: Search, connect: brave, sni: brave, h2: true, target: "/x", authz: brave, want: swapped},
		"consistent, openai bearer":            {svc: openai, connect: openai.Host, sni: openai.Host, target: "/v1/responses", host: openai.Host, want: swapped},
		"openai bearer, other host":            {svc: openai, connect: other, sni: other, target: "/v1/responses", host: other, want: verbatim},
		"connect other, sni+host brave":        {svc: Search, connect: other, sni: brave, target: "/x", host: brave, want: refused, wantStatus: http.StatusBadRequest},
		"connect brave, sni+host other":        {svc: Search, connect: brave, sni: other, target: "/x", host: other, want: refused, wantStatus: http.StatusBadRequest},
		"connect brave, host other":            {svc: Search, connect: brave, sni: brave, target: "/x", host: other, want: refused},
		"connect other, sni other, host brave": {svc: Search, connect: other, sni: other, target: "/x", host: brave, want: refused},
		"absolute other, host brave":           {svc: Search, connect: brave, sni: brave, target: "https://" + other + "/x", host: brave, want: refused},
		"absolute brave, host other":           {svc: Search, connect: brave, sni: brave, target: "https://" + brave + "/x", host: other, want: swapped},
		"absolute brave, sni other":            {svc: Search, connect: other, sni: other, target: "https://" + brave + "/x", host: other, want: refused},
		"h2 authority other, host brave":       {svc: Search, connect: brave, sni: brave, h2: true, target: "/x", authz: other, host: brave, want: refused},
		// HTTP/2 takes :authority as the host; the stray Host header is
		// not forwarded, so the provider is both matched and dialled.
		"h2 authority brave, host other": {svc: Search, connect: brave, sni: brave, h2: true, target: "/x", authz: brave, host: other, want: swapped},
		"h2 no authority, host other":    {svc: Search, connect: brave, sni: brave, h2: true, target: "/x", host: other, want: refused},
		"h2 sni brave, authority other":  {svc: Search, connect: other, sni: brave, h2: true, target: "/x", authz: other, want: refused},
		"host userinfo trick":            {svc: Search, connect: brave, sni: brave, target: "/x", host: brave + ":@" + other, want: refused},
		"h2 authority userinfo trick":    {svc: Search, connect: brave, sni: brave, h2: true, target: "/x", authz: brave + ":@" + other, want: refused},
		"host in brackets":               {svc: Search, connect: brave, sni: brave, target: "/x", host: "[" + brave + "]", want: refused},
		// A TLS request must agree with the CONNECT port, even when the
		// rule itself does not filter on port.
		"host with another port": {svc: Search, connect: brave, sni: brave, target: "/x", host: brave + ":8443", want: refused, wantStatus: http.StatusBadRequest},
		// Go's TLS client sends the SNI without the dot, which then differs.
		"host with trailing dot":   {svc: Search, connect: brave, sni: brave + ".", target: "/x", host: brave + ".", want: refused},
		"host in upper case":       {svc: Search, connect: brave, sni: brave, target: "/x", host: strings.ToUpper(brave), want: refused},
		"plain http in the tunnel": {svc: Search, connect: brave + ":80", target: "/x", host: brave, want: verbatim},
	}
	for name, p := range probes {
		header, value := p.svc.Header, alice
		key := searchKey
		if p.svc == openai {
			value, key = "Bearer "+alice, openaiKey
		}
		var status int
		var err error
		switch {
		case p.sni == "":
			status, err = tunnel.plain(p.connect, p.target, p.host, header, value)
		case p.h2:
			status, err = tunnel.h2(p.connect, p.sni, p.target, p.authz, p.host, header, value)
		default:
			status, err = tunnel.h1(p.connect, p.sni, p.target, p.host, header, value)
		}
		got, dialed := n.take(), n.takeDialed()
		checkDelivered(t, name, p.svc.Host, key, got, dialed)
		var o outcome
		switch {
		case len(got) == 0:
			o = refused
		case len(got) == 1 && strings.Contains(got[0].token+got[0].authorization, key):
			o = swapped
		default:
			o = verbatim
		}
		t.Logf("%s: status %d err %v -> %s; dialed %v; got %+v", name, status, err, names[o], dialed, got)
		if p.wantStatus != 0 && (err != nil || status != p.wantStatus || len(dialed) != 0) {
			t.Errorf("%s: status %d, err %v, dials %v; want HTTP %d before any dial", name, status, err, dialed, p.wantStatus)
		}
		if o != p.want {
			t.Errorf("%s: %s, want %s", name, names[o], names[p.want])
		}
	}

	// A client that follows the provider's redirect to another host sends
	// that host its own header, which holds the token: iron matches the new
	// request on its own host, so the key does not follow.
	for _, svc := range []Service{Search, openai} {
		value, key := alice, searchKey
		if svc == openai {
			value, key = "Bearer "+alice, openaiKey
		}
		request(t, run, "https://"+svc.Host+"/redirect", svc.Header, value)
		got, dialed := n.take(), n.takeDialed()
		checkDelivered(t, "redirect from "+svc.Name, svc.Host, key, got, dialed)
		if len(got) != 2 || got[1].server != "second" || !strings.Contains(got[0].token+got[0].authorization, key) {
			t.Errorf("redirect from %s was not followed as expected: %+v", svc.Name, got)
		}
	}
}

// checkDelivered fails if a key reached any server other than the one that
// stands for its own host, under any name but its own, or in a request iron
// dialled to another name.
func checkDelivered(t *testing.T, name, host, key string, got []seen, dialed []string) {
	t.Helper()
	carried := false
	for _, g := range got {
		if !strings.Contains(g.token+g.authorization+g.apiKey+g.google, key) {
			continue
		}
		carried = true
		if g.server != "main" || !strings.EqualFold(stripPort(g.host), host) {
			t.Errorf("%s: the key reached server %q as Host %q", name, g.server, g.host)
		}
	}
	if !carried {
		return
	}
	for _, d := range dialed {
		if stripPort(d) != host {
			t.Errorf("%s: a request carrying the key went with iron dialling %q", name, d)
		}
	}
}

func stripPort(h string) string {
	if host, _, err := net.SplitHostPort(h); err == nil {
		return host
	}
	return h
}

// tunnelClient builds requests by hand on iron's tunnel, so that the CONNECT
// target, the SNI and the request's own host can disagree in ways ordinary
// clients never produce.
type tunnelClient struct {
	t     *testing.T
	proxy string
	roots *x509.CertPool
}

func ironTunnel(t *testing.T, run string) tunnelClient {
	t.Helper()
	proxy, err := os.ReadFile(filepath.Join(run, "proxy"))
	must(t, err)
	ca, err := os.ReadFile(filepath.Join(run, "ca.crt"))
	must(t, err)
	pool := x509.NewCertPool()
	pool.AppendCertsFromPEM(ca)
	return tunnelClient{t: t, proxy: strings.TrimSpace(string(proxy)), roots: pool}
}

// connect opens a tunnel to target and returns the connection after iron's
// 200, or the status iron refused it with.
func (c tunnelClient) connect(target string) (net.Conn, *bufio.Reader, int, error) {
	conn, err := net.DialTimeout("tcp", c.proxy, 5*time.Second)
	if err != nil {
		return nil, nil, 0, err
	}
	conn.SetDeadline(time.Now().Add(10 * time.Second))
	if !strings.Contains(target, ":") {
		target += ":443"
	}
	fmt.Fprintf(conn, "CONNECT %s HTTP/1.1\r\nHost: %s\r\n\r\n", target, target)
	br := bufio.NewReader(conn)
	res, err := http.ReadResponse(br, &http.Request{Method: http.MethodConnect})
	if err != nil {
		conn.Close()
		return nil, nil, 0, err
	}
	if res.StatusCode != http.StatusOK {
		conn.Close()
		return nil, nil, res.StatusCode, nil
	}
	return conn, br, 0, nil
}

type bufConn struct {
	net.Conn
	r *bufio.Reader
}

func (b bufConn) Read(p []byte) (int, error) { return b.r.Read(p) }

func (c tunnelClient) tls(connect, sni string, protos ...string) (*tls.Conn, int, error) {
	conn, br, status, err := c.connect(connect)
	if conn == nil {
		return nil, status, err
	}
	tc := tls.Client(bufConn{conn, br}, &tls.Config{ServerName: sni, RootCAs: c.roots, NextProtos: protos})
	if err := tc.Handshake(); err != nil {
		conn.Close()
		return nil, 0, err
	}
	return tc, 0, nil
}

func roundTrip1(conn net.Conn, r *bufio.Reader, target, host, header, value string) (int, error) {
	fmt.Fprintf(conn, "GET %s HTTP/1.1\r\nHost: %s\r\n%s: %s\r\nConnection: close\r\n\r\n", target, host, header, value)
	res, err := http.ReadResponse(r, nil)
	if err != nil {
		return 0, err
	}
	io.Copy(io.Discard, res.Body)
	res.Body.Close()
	return res.StatusCode, nil
}

func (c tunnelClient) h1(connect, sni, target, host, header, value string) (int, error) {
	tc, status, err := c.tls(connect, sni, "http/1.1")
	if tc == nil {
		return status, err
	}
	defer tc.Close()
	return roundTrip1(tc, bufio.NewReader(tc), target, host, header, value)
}

func (c tunnelClient) plain(connect, target, host, header, value string) (int, error) {
	conn, br, status, err := c.connect(connect)
	if conn == nil {
		return status, err
	}
	defer conn.Close()
	return roundTrip1(conn, br, target, host, header, value)
}

// h2 sends one HTTP/2 request whose :authority and Host header are set
// independently; an empty one is left out.
func (c tunnelClient) h2(connect, sni, path, authority, host, header, value string) (int, error) {
	tc, status, err := c.tls(connect, sni, "h2")
	if tc == nil {
		return status, err
	}
	defer tc.Close()
	if p := tc.ConnectionState().NegotiatedProtocol; p != "h2" {
		return 0, fmt.Errorf("negotiated %q, not h2", p)
	}
	if _, err := io.WriteString(tc, http2.ClientPreface); err != nil {
		return 0, err
	}
	fr := http2.NewFramer(tc, tc)
	if err := fr.WriteSettings(); err != nil {
		return 0, err
	}
	var hb bytes.Buffer
	enc := hpack.NewEncoder(&hb)
	fields := []hpack.HeaderField{{Name: ":method", Value: "GET"}, {Name: ":scheme", Value: "https"}, {Name: ":path", Value: path}}
	if authority != "" {
		fields = append(fields, hpack.HeaderField{Name: ":authority", Value: authority})
	}
	if host != "" {
		fields = append(fields, hpack.HeaderField{Name: "host", Value: host})
	}
	fields = append(fields, hpack.HeaderField{Name: strings.ToLower(header), Value: value})
	for _, f := range fields {
		enc.WriteField(f)
	}
	if err := fr.WriteHeaders(http2.HeadersFrameParam{StreamID: 1, BlockFragment: hb.Bytes(), EndStream: true, EndHeaders: true}); err != nil {
		return 0, err
	}
	dec := hpack.NewDecoder(4096, nil)
	for {
		f, err := fr.ReadFrame()
		if err != nil {
			return 0, err
		}
		switch f := f.(type) {
		case *http2.SettingsFrame:
			if !f.IsAck() {
				fr.WriteSettingsAck()
			}
		case *http2.RSTStreamFrame:
			return 0, fmt.Errorf("stream reset: %v", f.ErrCode)
		case *http2.GoAwayFrame:
			return 0, fmt.Errorf("goaway: %v", f.ErrCode)
		case *http2.HeadersFrame:
			hf, err := dec.DecodeFull(f.HeaderBlockFragment())
			if err != nil {
				return 0, err
			}
			for _, h := range hf {
				if h.Name == ":status" {
					var s int
					fmt.Sscanf(h.Value, "%d", &s)
					return s, nil
				}
			}
		}
	}
}

//go:build linux

package ironproxy

import (
	"bufio"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/pem"
	"io"
	"math/big"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/slackgrant"
	"github.com/open-habitat/open-habitat/internal/slackread"
)

// TestMain lets the test binary stand in for `open-habitat iron exec`: the
// real thing replaces its process with iron-proxy, so it needs its own.
func TestMain(m *testing.M) {
	if os.Getenv("OH_IRON_HELPER") == "1" {
		if err := Run(os.Getenv("OH_IRON_STATE"), os.Getenv("OH_IRON_RUN"), os.Getenv("OH_IRON_BINARY"), nil); err != nil {
			os.Stderr.WriteString(err.Error() + "\n")
		}
		os.Exit(3)
	}
	os.Exit(m.Run())
}

// internetCert is a self-signed certificate for every host the test names.
func internetCert(t *testing.T) ([]byte, tls.Certificate) {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	must(t, err)
	tmpl := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "synthetic internet"},
		NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour), KeyUsage: x509.KeyUsageDigitalSignature | x509.KeyUsageCertSign,
		ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}, BasicConstraintsValid: true, IsCA: true,
		DNSNames: []string{SearchHost, "api.anthropic.com", "api.openai.com", "api.deepseek.com", "generativelanguage.googleapis.com", "api.moonshot.cn", "api.moonshot.ai", "other.example", "slack.com", "images.example", "video.example", "speech.example"}}
	der, err := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	must(t, err)
	return pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), tls.Certificate{Certificate: [][]byte{der}, PrivateKey: key}
}

type seen struct{ host, token, apiKey, authorization, google, server string }

// A synthetic internet: one TLS server standing for every host, recording the
// search header each request carried, reached by iron through a CONNECT
// forwarder because iron dials hosts by name.
type internet struct {
	mu        sync.Mutex
	got       []seen
	dialed    []string // the CONNECT targets iron asked the forwarder for
	caPEM     string
	forwarder string
}

func (n *internet) take() []seen {
	n.mu.Lock()
	defer n.mu.Unlock()
	g := n.got
	n.got = nil
	return g
}

func (n *internet) takeDialed() []string {
	n.mu.Lock()
	defer n.mu.Unlock()
	d := n.dialed
	n.dialed = nil
	return d
}

func newInternet(t *testing.T) *internet {
	t.Helper()
	return newInternetWithReply(t, func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte(`{}`)) })
}

func newInternetWithReply(t *testing.T, reply http.HandlerFunc) *internet {
	t.Helper()
	n := &internet{}
	certPEM, cert := internetCert(t)
	// Two servers behind the forwarder: "other.example" resolves to the
	// second and every other name to the first, so a request that matches
	// one host and is dialled to another shows which server received it.
	start := func(server string) *httptest.Server {
		s := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			n.mu.Lock()
			n.got = append(n.got, seen{host: r.Host, token: r.Header.Get(SearchHeader), apiKey: r.Header.Get("X-Api-Key"), authorization: r.Header.Get("Authorization"), google: r.Header.Get("X-Goog-Api-Key"), server: server})
			n.mu.Unlock()
			reply(w, r)
		}))
		s.TLS = &tls.Config{Certificates: []tls.Certificate{cert}}
		s.StartTLS()
		t.Cleanup(s.Close)
		return s
	}
	upstream, second := start("main"), start("second")
	n.caPEM = filepath.Join(t.TempDir(), "internet-ca.pem")
	must(t, os.WriteFile(n.caPEM, certPEM, 0600))
	fwd := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodConnect {
			n.mu.Lock()
			n.dialed = append(n.dialed, r.Host)
			n.mu.Unlock()
			target := upstream
			if host, _, _ := net.SplitHostPort(r.Host); host == "other.example" {
				target = second
			}
			dst, err := net.Dial("tcp", strings.TrimPrefix(target.URL, "https://"))
			if err != nil {
				http.Error(w, err.Error(), 502)
				return
			}
			conn, _, _ := w.(http.Hijacker).Hijack()
			conn.Write([]byte("HTTP/1.1 200 OK\r\n\r\n"))
			go func() { io.Copy(dst, conn); dst.Close() }()
			go func() { io.Copy(conn, dst); conn.Close() }()
			return
		}
		// A plain-HTTP request, which only the forwarder can see.
		n.mu.Lock()
		n.got = append(n.got, seen{host: "plain:" + r.Host, token: r.Header.Get(SearchHeader), authorization: r.Header.Get("Authorization")})
		n.mu.Unlock()
		w.Write([]byte(`{}`))
	}))
	t.Cleanup(fwd.Close)
	n.forwarder = fwd.URL
	return n
}

func startIron(t *testing.T, n *internet) (Dir, *Store, string) {
	t.Helper()
	dir, store, run, _ := startIronLogs(t, n)
	return dir, store, run
}

func startIronLogs(t *testing.T, n *internet) (Dir, *Store, string, func() string) {
	t.Helper()
	return startIronWithEnv(t, "HTTPS_PROXY="+n.forwarder, "HTTP_PROXY="+n.forwarder, "SSL_CERT_FILE="+n.caPEM,
		"IRON_PROXY_UPSTREAM_DENY_CIDRS=169.254.169.254/32")
}

func startIronWithEnv(t *testing.T, env ...string) (Dir, *Store, string, func() string) {
	t.Helper()
	bin := os.Getenv("OH_IRON_BINARY")
	if bin == "" {
		t.Skip("OH_IRON_BINARY names the pinned iron-proxy; scripts/test-web-search-iron.sh sets it")
	}
	root := t.TempDir()
	dir, run := filepath.Join(root, "iron"), filepath.Join(t.TempDir(), "run")
	must(t, os.Mkdir(run, 0755))
	cmd := exec.Command(os.Args[0], "-test.run=^$")
	cmd.Env = slices.DeleteFunc(os.Environ(), func(entry string) bool {
		key, _, _ := strings.Cut(entry, "=")
		switch strings.ToUpper(key) {
		case "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY", "IRON_PROXY_UPSTREAM_DENY_CIDRS":
			return true
		}
		return false
	})
	cmd.Env = append(cmd.Env, "OH_IRON_HELPER=1", "OH_IRON_STATE="+dir, "OH_IRON_RUN="+run)
	cmd.Env = append(cmd.Env, env...)
	out, _ := cmd.StdoutPipe()
	cmd.Stderr = cmd.Stdout
	must(t, cmd.Start())
	t.Cleanup(func() { cmd.Process.Kill(); cmd.Wait() })
	var logs strings.Builder
	var logsMu sync.Mutex
	readLogs := func() string {
		logsMu.Lock()
		defer logsMu.Unlock()
		return logs.String()
	}
	go func() {
		s := bufio.NewScanner(out)
		for s.Scan() {
			logsMu.Lock()
			logs.WriteString(s.Text() + "\n")
			logsMu.Unlock()
		}
	}()
	store := NewStore(dir)
	for i := 0; ; i++ {
		if store.Ready() {
			break
		}
		if i > 100 {
			t.Fatalf("iron did not start:\n%s", readLogs())
		}
		time.Sleep(100 * time.Millisecond)
	}
	t.Cleanup(func() {
		if t.Failed() {
			t.Logf("iron log:\n%s", readLogs())
		}
	})
	return Dir(dir), store, run, readLogs
}

// The test requires all targets to be locally bindable before sending any
// request. Run it in the loopback-only namespace documented in TESTING.md.
func TestRealIronDefaultMetadataDeny(t *testing.T) {
	if os.Getenv("OH_IRON_METADATA_NETNS") != "1" {
		t.Skip("requires synthetic metadata addresses in a networkless namespace")
	}
	var targets []string
	for _, ip := range []string{"169.254.169.254", "fd00:ec2::254", "fd20:ce::254"} {
		ln, err := net.Listen("tcp", net.JoinHostPort(ip, "0"))
		must(t, err)
		server := &httptest.Server{Listener: ln, Config: &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusNoContent)
		})}}
		server.Start()
		t.Cleanup(server.Close)
		targets = append(targets, server.URL)
	}
	_, _, defaultRun, _ := startIronWithEnv(t)
	_, _, controlRun, _ := startIronWithEnv(t, "IRON_PROXY_UPSTREAM_DENY_CIDRS=192.0.2.1/32")
	for _, target := range targets {
		u, err := url.Parse(target)
		must(t, err)
		if got := hostRequest(t, controlRun, target, u.Host, "X-Synthetic-Probe", "1"); got != http.StatusNoContent {
			t.Errorf("positive control %s: got %d", u.Hostname(), got)
		}
		if got := hostRequest(t, defaultRun, target, u.Host, "X-Synthetic-Probe", "1"); got != http.StatusBadGateway {
			t.Errorf("default deny %s: got %d, want 502", u.Hostname(), got)
		}
	}
}

func TestRealIronSlackReadAndCutoff(t *testing.T) {
	const key, otherKey = "xoxp-SYNTHETIC-DEMO", "xoxp-SYNTHETIC-OTHER"
	n := newInternetWithReply(t, func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer "+key && r.Header.Get("Authorization") != "Bearer "+otherKey {
			w.Write([]byte(`{"ok":false,"error":"invalid_auth"}`))
			return
		}
		// Simulate credentials accidentally included in successful content.
		w.Header().Set("X-OAuth-Scopes", "identify,channels:read,search:read.public")
		w.Write([]byte(`{"ok":true,"messages":["test message","` + key + `"]}`))
	})
	dir, store, run, logs := startIronLogs(t, n)
	ctx := context.Background()
	var a, b slackread.Binding
	a.Scopes = []string{"channels:read", "search:read.public"}
	b.Scopes = a.Scopes
	id := slackgrant.Identity{TeamID: "TDEMO", UserID: "UDEMO"}
	must(t, store.SetSlack(ctx, subjAlice, id, key, func(s string) error { a.Sentinel = s; return nil }))
	must(t, store.SetSlack(ctx, subjBob, id, otherKey, func(s string) error { b.Sentinel = s; return nil }))
	for _, v := range []struct {
		binding slackread.Binding
		key     string
	}{{a, key}, {b, otherKey}} {
		for _, q := range []slackread.Query{{TeamID: id.TeamID, Operation: "channels"}, {TeamID: id.TeamID, Operation: "history", Channel: "CDEMO"}, {TeamID: id.TeamID, Operation: "thread", Channel: "DDEMO", Thread: "123.000001"}, {TeamID: id.TeamID, Operation: "search", Query: "demo"}} {
			result, err := slackread.Read(ctx, run, v.binding, q)
			must(t, err)
			if !strings.Contains(string(result), "test message") || strings.Contains(string(result), key) || strings.Contains(string(result), v.binding.Sentinel) {
				t.Fatal("credential redaction or Slack result failed")
			}
			if g := n.take(); len(g) != 1 || g[0].authorization != "Bearer "+v.key {
				t.Fatal("iron did not substitute this workspace's credential")
			}
		}
	}
	for _, target := range []string{"https://other.example/api/conversations.list", "http://slack.com/api/conversations.list", "https://slack.com/api/auth.test", "https://slack.com/api/assistant.search.context"} {
		request(t, run, target, "Authorization", "Bearer "+a.Sentinel)
		if g := n.take(); len(g) != 1 || g[0].authorization != "Bearer "+a.Sentinel {
			t.Fatal("iron substituted outside a permitted host, TLS, method or path")
		}
	}
	must(t, store.RemoveSlack(ctx, subjAlice, id.TeamID, func() error { return nil }))
	if _, err := slackread.Read(ctx, run, a, slackread.Query{TeamID: id.TeamID, Operation: "channels"}); err != slackread.ErrUnavailable {
		t.Fatal("stale capability still works", err)
	}
	if g := n.take(); len(g) != 1 || g[0].authorization != "Bearer "+a.Sentinel {
		t.Fatal("removed route was still used")
	}
	for _, path := range []string{dir.config(), filepath.Join(run, "proxy"), filepath.Join(run, "ca.crt")} {
		data, err := os.ReadFile(path)
		must(t, err)
		if strings.Contains(string(data), key) || strings.Contains(string(data), otherKey) {
			t.Fatal("credential in rendered or public state")
		}
	}
	if text := logs(); strings.Contains(text, key) || strings.Contains(text, otherKey) {
		t.Fatal("credential in iron logs")
	}
}

// A request whose CONNECT target and inner Host header differ is refused by
// the pinned iron before anything is dialled, whichever of the two names the
// provider: the key never reaches a server, the provider's or any other.
func TestRealIronRefusesConnectTargetAndHostThatDiffer(t *testing.T) {
	n := newInternet(t)
	_, store, run := startIron(t, n)
	ctx := context.Background()
	alice, err := store.Token(ctx, subjAlice)
	must(t, err)
	must(t, store.SetOwn(ctx, subjAlice, Search, "ALICE-REAL-KEY-0123456789"))
	for name, c := range map[string]struct{ connect, host string }{
		"tunnel to another host, provider Host": {"https://other.example/x", SearchHost},
		"tunnel to the provider, another Host":  {"https://" + SearchHost + "/x", "other.example"},
		"neither names the provider":            {"https://other.example/x", "slack.com"},
	} {
		if status := hostRequest(t, run, c.connect, c.host, SearchHeader, alice); status != http.StatusBadRequest {
			t.Fatalf("%s: answered %d, want 400", name, status)
		}
		if g := n.take(); len(g) != 0 {
			t.Fatalf("%s: a server received %+v", name, g)
		}
	}
	// The matching request still works, and the provider's server receives it.
	search(t, run, "https://"+SearchHost+"/x", alice)
	if g := n.take(); len(g) != 1 || g[0].token != "ALICE-REAL-KEY-0123456789" || g[0].server != "main" {
		t.Fatalf("a matching request was not swapped and delivered: %+v", g)
	}
	search(t, run, "https://other.example/x", alice)
	if g := n.take(); len(g) != 1 || g[0].token != alice || g[0].server != "second" {
		t.Fatalf("another host's request was not delivered to its own server: %+v", g)
	}
}

// hostRequest is request with its own Host header, which differs from the host
// the client asks the tunnel to connect to; it returns the status iron gave.
func hostRequest(t *testing.T, run, target, host, header, value string) int {
	t.Helper()
	proxy, err := os.ReadFile(filepath.Join(run, "proxy"))
	must(t, err)
	ca, err := os.ReadFile(filepath.Join(run, "ca.crt"))
	must(t, err)
	pool := x509.NewCertPool()
	pool.AppendCertsFromPEM(ca)
	u, _ := url.Parse("http://" + strings.TrimSpace(string(proxy)))
	client := &http.Client{Timeout: 10 * time.Second, Transport: &http.Transport{Proxy: http.ProxyURL(u), TLSClientConfig: &tls.Config{RootCAs: pool}}}
	req, _ := http.NewRequest("GET", target, nil)
	req.Host = host
	req.Header.Set(header, value)
	res, err := client.Do(req)
	must(t, err)
	res.Body.Close()
	return res.StatusCode
}

func search(t *testing.T, run, target, token string) {
	t.Helper()
	request(t, run, target, SearchHeader, token)
}

// request is one request by a person's client with one header, through iron's
// tunnel, trusting only the CA iron published.
func request(t *testing.T, run, target, header, value string) {
	t.Helper()
	proxy, err := os.ReadFile(filepath.Join(run, "proxy"))
	must(t, err)
	ca, err := os.ReadFile(filepath.Join(run, "ca.crt"))
	must(t, err)
	pool := x509.NewCertPool()
	if !pool.AppendCertsFromPEM(ca) {
		t.Fatal("published CA is not a certificate")
	}
	u, _ := url.Parse("http://" + strings.TrimSpace(string(proxy)))
	client := &http.Client{Timeout: 10 * time.Second, Transport: &http.Transport{Proxy: http.ProxyURL(u), TLSClientConfig: &tls.Config{RootCAs: pool}}}
	req, _ := http.NewRequest("GET", target, nil)
	req.Header.Set(header, value)
	res, err := client.Do(req)
	if err != nil {
		t.Fatalf("%s: %v", target, err)
	}
	res.Body.Close()
}

// The pinned iron-proxy, started the way the service starts it, swaps a
// person's token for their key only on the provider's own host over TLS, and
// nowhere else.
func TestRealIronSwapsTokenOnlyOnTheProviderHost(t *testing.T) {
	n := newInternet(t)
	dir, store, run := startIron(t, n)
	ctx := context.Background()
	alice, err := store.Token(ctx, subjAlice)
	must(t, err)
	bob, err := store.Token(ctx, subjBob)
	must(t, err)
	must(t, store.SetOwn(ctx, subjAlice, Search, "ALICE-REAL-KEY-0123456789"))
	api := "https://" + SearchHost + "/res/v1/web/search?q=x"

	search(t, run, api, alice)
	if g := n.take(); len(g) != 1 || g[0].token != "ALICE-REAL-KEY-0123456789" {
		t.Fatalf("alice's search reached the provider as %v", g)
	}
	// Bob has no key, and no site key exists: his token goes through as it is.
	search(t, run, api, bob)
	if g := n.take(); len(g) != 1 || g[0].token != bob {
		t.Fatalf("bob's keyless search reached the provider as %v", g)
	}
	// Alice's token elsewhere, in TLS or in the clear, is never swapped.
	search(t, run, "https://other.example/res/v1/web/search", alice)
	search(t, run, "http://"+SearchHost+"/res/v1/web/search", alice)
	for _, g := range n.take() {
		if g.token != alice {
			t.Fatalf("alice's token was swapped for %q at %s", g.token, g.host)
		}
	}
	// The site's key serves everyone who has none of their own, through a
	// reload and without a key of its own in iron's configuration.
	site(t, dir, "brave")
	must(t, store.Apply(ctx))
	search(t, run, api, bob)
	if g := n.take(); len(g) != 1 || g[0].token != "SITE-KEY-0123456789" {
		t.Fatalf("bob's search with the site key reached the provider as %v", g)
	}
	// Removing alice's key and token ends her route; a changed site key
	// applies at the next reload.
	must(t, store.Revoke(ctx, subjAlice))
	search(t, run, api, alice)
	if g := n.take(); len(g) != 1 || g[0].token != alice {
		t.Fatalf("a revoked person's token was swapped: %v", g)
	}
	b, _ := os.ReadFile(dir.config())
	for _, secret := range []string{"ALICE-REAL-KEY", "SITE-KEY-0123"} {
		if strings.Contains(string(b), secret) {
			t.Fatal("iron's configuration holds a key")
		}
	}
}

// Model provider keys: one token per person swaps for the person's key of
// whichever provider the request is for, in the header that provider uses
// (the key inside "Bearer …" for OpenAI), only on that provider's host, and
// never in a header the route does not name.
func TestRealIronSwapsModelKeysPerProviderHostAndHeader(t *testing.T) {
	n := newInternet(t)
	dir, store, run := startIron(t, n)
	ctx := context.Background()
	alice, err := store.Token(ctx, subjAlice)
	must(t, err)
	anthropic, _ := ModelService("anthropic")
	openai, _ := ModelService("openai")
	must(t, store.SetOwn(ctx, subjAlice, anthropic, "sk-ant-ALICE-0123456789012345"))
	must(t, store.SetOwn(ctx, subjAlice, openai, "sk-ALICE-OPENAI-0123456789"))
	deepseek, _ := ModelService("deepseek")
	google, _ := ModelService("google")
	must(t, store.SetOwn(ctx, subjAlice, deepseek, "sk-ALICE-DEEPSEEK-0123456789"))
	must(t, store.SetOwn(ctx, subjAlice, google, "AIzaALICE-GOOGLE-0123456789012345678901"))

	request(t, run, "https://api.anthropic.com/v1/messages", "X-Api-Key", alice)
	request(t, run, "https://api.openai.com/v1/responses", "Authorization", "Bearer "+alice)
	g := n.take()
	if len(g) != 2 || g[0].apiKey != "sk-ant-ALICE-0123456789012345" || g[1].authorization != "Bearer sk-ALICE-OPENAI-0123456789" {
		t.Fatalf("the providers saw %+v", g)
	}
	request(t, run, "https://api.deepseek.com/chat/completions", "Authorization", "Bearer "+alice)
	request(t, run, "https://generativelanguage.googleapis.com/v1beta/models/m:streamGenerateContent", "X-Goog-Api-Key", alice)
	g = n.take()
	if len(g) != 2 || g[0].authorization != "Bearer sk-ALICE-DEEPSEEK-0123456789" || g[1].google != "AIzaALICE-GOOGLE-0123456789012345678901" {
		t.Fatalf("DeepSeek and Google saw %+v", g)
	}
	// The token is not swapped in a header or on a host a route does not name.
	request(t, run, "https://api.anthropic.com/v1/messages", "Authorization", "Bearer "+alice)
	request(t, run, "https://api.openai.com/v1/responses", "X-Api-Key", alice)
	request(t, run, "https://other.example/v1/messages", "X-Api-Key", alice)
	for _, got := range n.take() {
		if strings.Contains(got.apiKey+got.authorization, "ALICE") {
			t.Fatalf("a token was swapped where no route names it: %+v", got)
		}
	}
	// A request over plain HTTP never carries the key, either.
	request(t, run, "http://api.openai.com/v1/responses", "Authorization", "Bearer "+alice)
	for _, got := range n.take() {
		if strings.Contains(got.authorization, "ALICE") {
			t.Fatalf("the key was swapped in over plain HTTP: %+v", got)
		}
	}

	// A regional site key has a distinct field and host. Check the real
	// loader, including an old rule between writing and reloading.
	const cn = "sk-synthetic-china-moonshot-key"
	const global = "sk-synthetic-global-moonshot-key"
	must(t, dir.writeFile(dir.SiteAIPath(), []byte(`{"version":2,"provider":"moonshotai-cn","key_moonshotai-cn":"`+cn+`"}`)))
	must(t, store.Apply(ctx))
	request(t, run, "https://api.moonshot.cn/v1/chat/completions", "Authorization", "Bearer "+alice)
	if g := n.take(); len(g) != 1 || g[0].authorization != "Bearer "+cn {
		t.Fatal("the regional site key did not reach its own host")
	}
	must(t, dir.writeFile(dir.SiteAIPath(), []byte(`{"version":2,"provider":"moonshotai","key_moonshotai":"`+global+`"}`)))
	request(t, run, "https://api.moonshot.cn/v1/chat/completions", "Authorization", "Bearer "+alice)
	if g := n.take(); len(g) != 1 || g[0].authorization == "Bearer "+global {
		t.Fatal("an old binding used the other route's key")
	}
	must(t, store.Apply(ctx))
	request(t, run, "https://api.moonshot.cn/v1/chat/completions", "Authorization", "Bearer "+alice)
	request(t, run, "https://api.moonshot.ai/v1/chat/completions", "Authorization", "Bearer "+alice)
	if g := n.take(); len(g) != 2 || g[0].authorization != "Bearer "+alice || g[1].authorization != "Bearer "+global {
		t.Fatal("new site key did not bind only to its own route")
	}
}

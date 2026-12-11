//go:build linux

package secrets

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/json"
	"encoding/pem"
	"math/big"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"os/signal"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

// TestFakeIron is a stand-in iron for the holder's tests: it binds the
// configured tunnel listener, records its pid and the key it was given in
// its HOME, and serves until signalled.
func TestFakeIron(t *testing.T) {
	if os.Getenv("FAKE_IRON") != "1" {
		t.Skip("helper process")
	}
	var path string
	for i, a := range os.Args {
		if a == "-config" && i+1 < len(os.Args) {
			path = os.Args[i+1]
		}
	}
	var cfg struct {
		Proxy struct {
			Tunnel string `json:"tunnel_listen"`
		} `json:"proxy"`
		Transforms []struct {
			Name   string `json:"name"`
			Config struct {
				Secrets []struct {
					Source struct{ Path string } `json:"source"`
				} `json:"secrets"`
			} `json:"config"`
		} `json:"transforms"`
	}
	b, err := os.ReadFile(path)
	if err != nil || json.Unmarshal(b, &cfg) != nil {
		os.Exit(3)
	}
	key, _ := os.ReadFile(cfg.Transforms[1].Config.Secrets[0].Source.Path)
	ln, err := net.Listen("unix", strings.TrimPrefix(cfg.Proxy.Tunnel, "unix:"))
	if err != nil {
		os.Exit(4)
	}
	home := os.Getenv("HOME")
	f, _ := os.OpenFile(filepath.Join(home, "fake-iron.log"), os.O_WRONLY|os.O_APPEND|os.O_CREATE, 0600)
	f.WriteString(strconv.Itoa(os.Getpid()) + " " + string(key) + " " + os.Getenv("IRON_PROXY_UNIX_PEER_UIDS") + "\n")
	f.Close()
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGTERM)
	<-sig
	ln.Close()
	os.Exit(0)
}

type egressFixture struct {
	e     *Egress
	state string
	use   string
}

func newEgressFixture(t *testing.T) *egressFixture {
	t.Helper()
	root := t.TempDir()
	state := filepath.Join(root, "s")
	use := filepath.Join(root, "u")
	if err := os.Mkdir(state, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(use, 0700); err != nil {
		t.Fatal(err)
	}
	if err := syscall.Chmod(use, 02750); err != nil {
		t.Fatal(err)
	}
	self, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	script := filepath.Join(root, "iron")
	body := "#!/bin/sh\nFAKE_IRON=1 exec " + self + " -test.run=^TestFakeIron$ -- \"$@\"\n"
	if err := os.WriteFile(script, []byte(body), 0700); err != nil {
		t.Fatal(err)
	}
	oldBin, oldFixture := ironBinary, fixtureTools
	ironBinary, fixtureTools = script, true
	t.Cleanup(func() { ironBinary, fixtureTools = oldBin, oldFixture })
	c := Config{Person: "alice", UID: os.Geteuid(), PersonUID: os.Getegid(), State: state}
	f := &egressFixture{e: newEgressAt(c, use), state: state, use: use}
	t.Cleanup(f.e.Close)
	return f
}

// launches is the fake iron's log: one "pid key peer-uids" line per start.
func (f *egressFixture) launches() [][]string {
	b, _ := os.ReadFile(filepath.Join(f.state, egressStoreDir, "fake-iron.log"))
	var out [][]string
	for _, l := range strings.Split(strings.TrimSpace(string(b)), "\n") {
		if l != "" {
			out = append(out, strings.Fields(l))
		}
	}
	return out
}

func alive(pid string) bool {
	n, _ := strconv.Atoi(pid)
	return n > 0 && syscall.Kill(n, 0) == nil
}

const keyA, keyB = "BSAkeyAAAAAAAAAAAAAAAAAAAAAAAAA", "BSAkeyBBBBBBBBBBBBBBBBBBBBBBBBB"

func TestEgressServesStoredKeyAndPublishesNoSecret(t *testing.T) {
	f := newEgressFixture(t)
	if got := f.e.Status(); got != EgressAbsent {
		t.Fatal("new route", got)
	}
	for _, bad := range []string{"", "short", braveSearch.Sentinel, strings.Repeat("a", 257), "has space in it key", "key/with/slashes00"} {
		if f.e.SetKey(bad) == nil {
			t.Fatalf("accepted key %q", bad)
		}
	}
	if err := f.e.SetKey(keyA); err != nil {
		t.Fatal(err)
	}
	if got := f.e.Status(); got != EgressReady {
		t.Fatal("after key", got)
	}
	l := f.launches()
	if len(l) != 1 || l[0][1] != keyA || l[0][2] != strconv.Itoa(os.Getegid()) {
		t.Fatal("iron start", l)
	}
	st, err := os.Lstat(filepath.Join(f.state, egressStoreDir, "key"))
	if err != nil || st.Mode().Perm() != 0600 {
		t.Fatal("key file", st, err)
	}
	sock, err := os.Lstat(filepath.Join(f.use, proxyUseName))
	if err != nil || sock.Mode()&os.ModeSocket == 0 || sock.Mode().Perm() != 0660 {
		t.Fatal("tunnel socket", sock, err)
	}
	pubSt, err := os.Lstat(filepath.Join(f.use, egressUseName))
	if err != nil || pubSt.Mode().Perm() != 0640 || pubSt.Mode()&os.ModeType != 0 {
		t.Fatal("published file", pubSt, err)
	}
	raw, _ := os.ReadFile(filepath.Join(f.use, egressUseName))
	if strings.Contains(string(raw), keyA) {
		t.Fatal("published the key")
	}
	var pub EgressPublished
	if err := json.Unmarshal(raw, &pub); err != nil || pub.Version != 1 || len(pub.Routes) != 1 ||
		pub.Routes[0] != (EgressUseRoute{Name: "brave-search", Authority: "api.search.brave.com:443", Sentinel: braveSearch.Sentinel}) {
		t.Fatal("published route", string(raw), err)
	}
	// The route's CA vouches for the route's host alone.
	block, _ := pem.Decode([]byte(pub.CA))
	ca, err := x509.ParseCertificate(block.Bytes)
	if err != nil {
		t.Fatal(err)
	}
	caKeyPEM, _ := os.ReadFile(filepath.Join(f.state, egressStoreDir, "ca.key"))
	kb, _ := pem.Decode(caKeyPEM)
	caKey, err := x509.ParseECPrivateKey(kb.Bytes)
	if err != nil {
		t.Fatal(err)
	}
	roots := x509.NewCertPool()
	roots.AddCert(ca)
	for host, ok := range map[string]bool{"api.search.brave.com": true, "evil.test": false, "search.brave.com": false} {
		leafKey, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
		tmpl := &x509.Certificate{SerialNumber: big.NewInt(2), Subject: pkix.Name{CommonName: host}, DNSNames: []string{host},
			NotBefore: time.Now().Add(-time.Minute), NotAfter: time.Now().Add(time.Hour), ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}}
		der, err := x509.CreateCertificate(rand.Reader, tmpl, ca, &leafKey.PublicKey, caKey)
		if err != nil {
			t.Fatal(err)
		}
		leaf, _ := x509.ParseCertificate(der)
		_, verr := leaf.Verify(x509.VerifyOptions{Roots: roots, DNSName: host})
		if (verr == nil) != ok {
			t.Fatalf("leaf for %s verified=%v: %v", host, verr == nil, verr)
		}
	}
	// The configuration binds host, port, method, path and header, requires
	// TLS and the sentinel, and puts only the tunnel outside private state.
	cfgRaw, _ := os.ReadFile(filepath.Join(f.state, egressStoreDir, "iron.json"))
	var cfg map[string]any
	if err := json.Unmarshal(cfgRaw, &cfg); err != nil {
		t.Fatal(err)
	}
	proxy := cfg["proxy"].(map[string]any)
	if proxy["tunnel_listen"] != "unix:"+filepath.Join(f.use, proxyUseName) {
		t.Fatal("tunnel", proxy)
	}
	for _, k := range []string{"http_listen", "https_listen"} {
		if !strings.HasPrefix(proxy[k].(string), "unix:"+filepath.Join(f.state, egressStoreDir, "run")+"/") {
			t.Fatal("listener outside private state", k, proxy[k])
		}
	}
	for _, want := range []string{`"port": 443`, `"require": true`, `"require_tls": true`, `"X-Subscription-Token"`, `"/res/v1/web/search"`, `"CONNECT"`, `"mode": "mitm"`, `"127.0.0.0/8"`} {
		if !strings.Contains(string(cfgRaw), want) {
			t.Fatal("configuration lacks", want)
		}
	}
	if strings.Contains(string(cfgRaw), keyA) {
		t.Fatal("configuration holds the key")
	}
}

func TestEgressReplaceReapsTheOldGenerationFirst(t *testing.T) {
	f := newEgressFixture(t)
	if err := f.e.SetKey(keyA); err != nil {
		t.Fatal(err)
	}
	pub1, _ := os.ReadFile(filepath.Join(f.use, egressUseName))
	if err := f.e.SetKey(keyB); err != nil {
		t.Fatal(err)
	}
	l := f.launches()
	if len(l) != 2 || l[1][1] != keyB {
		t.Fatal("replacement", l)
	}
	if alive(l[0][0]) {
		t.Fatal("the iron holding the old key still runs")
	}
	pub2, _ := os.ReadFile(filepath.Join(f.use, egressUseName))
	if string(pub1) != string(pub2) {
		t.Fatal("a key change replaced the route's trust; managed processes would need a restart")
	}
	// A crashed iron is restarted with the stored key.
	pid, _ := strconv.Atoi(l[1][0])
	if err := syscall.Kill(pid, syscall.SIGKILL); err != nil {
		t.Fatal(err)
	}
	eventually(t, "restart", func() bool { return len(f.launches()) == 3 && f.e.Status() == EgressReady })
	if l := f.launches(); l[2][1] != keyB {
		t.Fatal("restart key", l)
	}
}

// A replacement that fails after the old iron was stopped serves nothing,
// even when a crash restart was waiting out its backoff.
func TestEgressFailedReplacementCancelsPendingRestart(t *testing.T) {
	f := newEgressFixture(t)
	if err := f.e.SetKey(keyA); err != nil {
		t.Fatal(err)
	}
	pid, _ := strconv.Atoi(f.launches()[0][0])
	if err := syscall.Kill(pid, syscall.SIGKILL); err != nil {
		t.Fatal(err)
	}
	eventually(t, "crash seen", func() bool { return f.e.Status() == EgressUnavailable })
	// key.next cannot be written: a non-empty directory sits in its place.
	blocker := filepath.Join(f.state, egressStoreDir, "key.next")
	if err := os.MkdirAll(filepath.Join(blocker, "x"), 0700); err != nil {
		t.Fatal(err)
	}
	if f.e.SetKey(keyB) == nil {
		t.Fatal("replacement succeeded without its key file")
	}
	time.Sleep(3 * time.Second) // past the first restart's backoff
	if l := f.launches(); len(l) != 1 || f.e.Status() != EgressUnavailable {
		t.Fatal("a pending restart served the old key after a failed replacement", l, f.e.Status())
	}
}

func TestEgressDisconnectForgetsKeyAndRoute(t *testing.T) {
	f := newEgressFixture(t)
	if err := f.e.SetKey(keyA); err != nil {
		t.Fatal(err)
	}
	pid := f.launches()[0][0]
	if err := f.e.Disconnect(); err != nil {
		t.Fatal(err)
	}
	if alive(pid) {
		t.Fatal("iron survived disconnect")
	}
	if f.e.Status() != EgressAbsent {
		t.Fatal("status", f.e.Status())
	}
	for _, p := range []string{filepath.Join(f.use, proxyUseName), filepath.Join(f.use, egressUseName),
		filepath.Join(f.state, egressStoreDir, "key"), filepath.Join(f.state, egressStoreDir, "ca.key"), filepath.Join(f.state, egressStoreDir, "ca.crt")} {
		if _, err := os.Lstat(p); !os.IsNotExist(err) {
			t.Fatal("disconnect kept", p, err)
		}
	}
	// A companion restart without a key starts nothing.
	f.e.Close()
	again := newEgressAt(f.e.c, f.use)
	defer again.Close()
	if again.Status() != EgressAbsent || len(f.launches()) != 1 {
		t.Fatal("restart without key", again.Status(), f.launches())
	}
}

func TestEgressRestartServesStoredKeyAndRefusesForeignEntries(t *testing.T) {
	f := newEgressFixture(t)
	if err := f.e.SetKey(keyA); err != nil {
		t.Fatal(err)
	}
	f.e.Close()
	again := newEgressAt(f.e.c, f.use)
	if again.Status() != EgressReady || len(f.launches()) != 2 || f.launches()[1][1] != keyA {
		t.Fatal("restart", again.Status(), f.launches())
	}
	again.Close()
	// An entry in the tunnel's place that is not a socket is never removed,
	// and the route stays unavailable.
	if err := os.WriteFile(filepath.Join(f.use, proxyUseName), nil, 0600); err != nil {
		t.Fatal(err)
	}
	third := newEgressAt(f.e.c, f.use)
	defer third.Close()
	if third.Status() != EgressUnavailable {
		t.Fatal("served over a foreign entry", third.Status())
	}
	if st, err := os.Lstat(filepath.Join(f.use, proxyUseName)); err != nil || !st.Mode().IsRegular() {
		t.Fatal("removed a foreign entry", err)
	}
}

func TestEgressUntrustedIronServesNothing(t *testing.T) {
	f := newEgressFixture(t)
	fixtureTools = false // the fake is the test user's, not root's
	if err := f.e.SetKey(keyA); err != nil {
		t.Fatal(err)
	}
	if f.e.Status() != EgressUnavailable || len(f.launches()) != 0 {
		t.Fatal("ran an untrusted iron", f.e.Status(), f.launches())
	}
	if _, err := os.Lstat(filepath.Join(f.use, egressUseName)); !os.IsNotExist(err) {
		t.Fatal("published a route nothing serves")
	}
}

func TestEgressControlIsWriteOnly(t *testing.T) {
	f := newEgressFixture(t)
	h := handler(Config{Person: "alice", State: "/nonexistent-state"}, nil, nil, f.e)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		if body == "" {
			r.ContentLength = 0
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	for _, c := range []struct {
		method, path, body string
		code               int
	}{
		{"GET", "/v1/egress/brave-search/status", "", 400},
		{"POST", "/v1/egress/other/status", "", 404},
		{"POST", "/v1/egress/brave-search/read", "", 404},
		{"POST", "/v1/egress/brave-search/key", `{"key":"` + keyA + `","extra":1}`, 400},
		{"POST", "/v1/egress/brave-search/key", `{"key":"bad key"}`, 400},
		{"POST", "/v1/egress/brave-search/status?x=1", "", 400},
		{"POST", "/v1/egress/brave-search/disconnect", "{}", 400},
	} {
		if w := do(c.method, c.path, c.body); w.Code != c.code {
			t.Fatalf("%s %s %s: %d", c.method, c.path, c.body, w.Code)
		}
	}
	w := do("POST", "/v1/egress/brave-search/key", `{"key":"`+keyA+`"}`)
	if w.Code != http.StatusOK || strings.Contains(w.Body.String(), keyA) || !strings.Contains(w.Body.String(), `"state":"ready"`) {
		t.Fatal("key", w.Code, w.Body.String())
	}
	w = do("POST", "/v1/egress/brave-search/status", "")
	if w.Code != http.StatusOK || strings.Contains(w.Body.String(), keyA) || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("status", w.Code, w.Body.String())
	}
	var reply EgressReply
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil || reply != (EgressReply{Version: 1, Route: "brave-search", State: EgressReady}) {
		t.Fatal("status reply", w.Body.String())
	}
	if w := do("POST", "/v1/egress/brave-search/disconnect", ""); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"state":"absent"`) {
		t.Fatal("disconnect", w.Code, w.Body.String())
	}
	// Without a holder, the routes do not exist.
	if w := httptest.NewRecorder(); true {
		Handler(Config{Person: "alice", State: "/nonexistent-state"}, nil, nil).ServeHTTP(w, httptest.NewRequest("POST", "/v1/egress/brave-search/status", nil))
		if w.Code != http.StatusNotFound {
			t.Fatal("routes without a holder", w.Code)
		}
	}
}

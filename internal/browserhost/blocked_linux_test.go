//go:build linux

package browserhost

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestChromeArgsMakeBlockedHostsUnresolvable(t *testing.T) {
	if strings.Contains(strings.Join(chromeArgs(Config{Profile: "/p"}), " "), "host-resolver-rules") {
		t.Fatal("no host is blocked, yet the resolver is configured")
	}
	args := chromeArgs(Config{Profile: "/p", BlockHosts: []string{"Habitat.Example.", "other.example"}})
	want := "--host-resolver-rules=MAP habitat.example ~NOTFOUND, MAP habitat.example. ~NOTFOUND, MAP other.example ~NOTFOUND, MAP other.example. ~NOTFOUND"
	found := false
	for _, a := range args {
		found = found || a == want
	}
	if !found {
		t.Fatalf("args %q lack %q", args, want)
	}
}

func TestValidHostAcceptsNothingThatAddsARule(t *testing.T) {
	for _, ok := range []string{"habitat.example", "a-b.example.org", "10.0.0.1", "[2001:db8::1]"} {
		if !ValidHost(ok) {
			t.Fatalf("%q refused", ok)
		}
	}
	for _, bad := range []string{"", "a.example, MAP b.example 192.0.2.4", "a b", "*.example", "a.example:8443", "[::1]x", "[g::1]", "[]", "a.example/x", strings.Repeat("a", 254)} {
		if ValidHost(bad) {
			t.Fatalf("%q accepted", bad)
		}
	}
}

func TestTheAgentIsToldTheSiteAddressIsClosed(t *testing.T) {
	c := newFakeChrome(t)
	c.mux.blocked = normalHosts([]string{"habitat.example"})
	ag := connectAgent(t, c)
	refused := []map[string]any{
		{"id": 1, "method": "Page.navigate", "sessionId": "S1", "params": map[string]any{"url": "https://habitat.example/auth/github/start"}},
		{"id": 2, "method": "Page.navigate", "sessionId": "S1", "params": map[string]any{"url": "HTTPS://Habitat.Example./auth/link"}},
		{"id": 3, "method": "Target.createTarget", "params": map[string]any{"url": "https://habitat.example:8443/"}},
		{"id": 4, "method": "Target.createBrowserContext", "params": map[string]any{"proxyServer": "socks5://127.0.0.1:1"}},
		{"id": 5, "method": "Page.navigate", "params": map[string]any{"url": 5}},
		{"id": 8, "method": "Target.exposeDevToolsProtocol", "sessionId": "S1", "params": map[string]any{"bindingName": "cdp"}},
	}
	for _, cmd := range refused {
		ag.send(cmd)
		m := ag.recv()
		if m["id"] != float64(cmd["id"].(int)) || m["error"] == nil || m["sessionId"] != cmd["sessionId"] {
			t.Fatalf("%v answered %v", cmd, m)
		}
		if msg := fmt.Sprint(m["error"]); !strings.Contains(msg, "site's own address") {
			t.Fatalf("refusal does not say why: %s", msg)
		}
	}
	// Other addresses, and a context without a proxy, still pass.
	ag.send(map[string]any{"id": 6, "method": "Page.navigate", "params": map[string]any{"url": "https://github.com/"}})
	if m := c.next(); m["method"] != "Page.navigate" {
		t.Fatalf("Chrome got %v", m)
	}
	ag.send(map[string]any{"id": 7, "method": "Target.createBrowserContext", "params": map[string]any{}})
	if m := c.next(); m["method"] != "Target.createBrowserContext" {
		t.Fatalf("Chrome got %v", m)
	}
	ag.send(map[string]any{"id": 9, "method": "Target.createBrowserContext"})
	if m := c.next(); m["method"] != "Target.createBrowserContext" {
		t.Fatalf("Chrome got %v", m)
	}
}

// Real Chrome: whatever the page does, a request for the blocked host never
// leaves the browser, while the same server under its other name is reached.
//
//	OH_SITE_SETTINGS_CHROME=/opt/google/chrome/google-chrome
//
// "localhost" stands in for the site's name: the test server answers on both.
func TestNativeBlockedHostIsNeverRequested(t *testing.T) {
	chrome := os.Getenv("OH_SITE_SETTINGS_CHROME")
	if chrome == "" {
		t.Skip("set OH_SITE_SETTINGS_CHROME to a sandbox-capable Chromium executable")
	}
	var mu sync.Mutex
	hosts := map[string]bool{}
	ln, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	port := ln.Addr().(*net.TCPAddr).Port
	srv := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		hosts[strings.Split(r.Host, ":")[0]+r.URL.Path] = true
		mu.Unlock()
		switch r.URL.Path {
		case "/redirect":
			http.Redirect(w, r, fmt.Sprintf("http://localhost:%d/via-redirect", port), 302)
		case "/":
			w.Header().Set("Content-Type", "text/html")
			fmt.Fprintf(w, `<iframe src="http://localhost:%[1]d/via-frame"></iframe>
<iframe src="http://localhost.:%[1]d/via-dotted-frame"></iframe>
<script>
fetch('http://localhost:%[1]d/via-fetch', {mode: 'no-cors'}).catch(() => {});
window.open('http://localhost:%[1]d/via-popup');
setTimeout(() => { location.href = '/redirect'; }, 1500);
setTimeout(() => fetch('/allowed'), 300);
</script>`, port)
		}
	}))
	srv.Listener.Close()
	srv.Listener = ln
	srv.Start()
	defer srv.Close()
	profile := filepath.Join(t.TempDir(), "profile")
	if err := preparePreferences(profile); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()
	read, input, _ := os.Pipe()
	output, write, _ := os.Pipe()
	defer input.Close()
	defer output.Close()
	cfg := Config{Profile: profile, Cache: filepath.Join(profile, "Cache"), Width: 1000, Height: 800, BlockHosts: []string{"localhost"},
		ChromeArgs: []string{"--headless", fmt.Sprintf("http://127.0.0.1:%d/", port)}}
	cmd := exec.CommandContext(ctx, chrome, chromeArgs(cfg)...)
	cmd.ExtraFiles = []*os.File{read, write}
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	read.Close()
	write.Close()
	go io.Copy(io.Discard, output)
	done := make(chan error, 1)
	go func() { done <- cmd.Wait() }()
	defer func() { cancel(); <-done }()
	deadline := time.Now().Add(10 * time.Second)
	for time.Now().Before(deadline) {
		mu.Lock()
		seen := hosts["127.0.0.1/redirect"] && hosts["127.0.0.1/allowed"]
		mu.Unlock()
		if seen {
			break
		}
		time.Sleep(100 * time.Millisecond)
	}
	time.Sleep(1500 * time.Millisecond)
	mu.Lock()
	defer mu.Unlock()
	if !hosts["127.0.0.1/allowed"] || !hosts["127.0.0.1/redirect"] {
		t.Fatalf("the unblocked name was not reached: %v: %s", hosts, stderr.String())
	}
	for k := range hosts {
		if strings.HasPrefix(k, "localhost") {
			t.Fatalf("a request for the blocked host reached the server: %s", k)
		}
	}
}

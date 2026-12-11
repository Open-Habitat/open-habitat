//go:build linux

// Package lab is the end-to-end proof for the web search key behind iron
// (ADR 0044): the pinned iron-proxy run by systemd (a transient user unit
// with the service's sandbox and its real `iron exec` command), the gateway's
// store and the person's daemon writing the key and token as in production,
// and real Pi from the core runtime searching through a synthetic model and a
// synthetic search service. scripts/test-web-search-iron.sh sets it up; the
// test skips without it.
package lab

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"io"
	"math/big"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/daemon"
	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/internal/transport"
)

// The people's subjects, which iron tells them apart by.
const (
	aliceID = "42"
	bobID   = "43"
)

const realKey = "BSAreal00000000000000000000Qx42"

type request struct{ host, token string }

type internet struct {
	mu   sync.Mutex
	seen []request
}

func (n *internet) take() []request {
	n.mu.Lock()
	defer n.mu.Unlock()
	s := n.seen
	n.seen = nil
	return s
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func cert(t *testing.T) ([]byte, tls.Certificate) {
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	must(t, err)
	tmpl := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "synthetic internet"},
		NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour), KeyUsage: x509.KeyUsageDigitalSignature | x509.KeyUsageCertSign,
		ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}, BasicConstraintsValid: true, IsCA: true, DNSNames: []string{ironproxy.SearchHost}}
	der, err := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	must(t, err)
	return pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), tls.Certificate{Certificate: [][]byte{der}, PrivateKey: key}
}

// syntheticInternet is a search service that knows one key, and the
// CONNECT forwarder iron reaches it through (iron dials hosts by name).
func syntheticInternet(t *testing.T, n *internet) (forwarder, caFile string) {
	pemBytes, c := cert(t)
	brave := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token := r.Header.Get(ironproxy.SearchHeader)
		n.mu.Lock()
		n.seen = append(n.seen, request{r.Host, token})
		n.mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		if token != realKey {
			w.WriteHeader(401)
			io.WriteString(w, `{"error":{"code":"SUBSCRIPTION_TOKEN_INVALID"}}`)
			return
		}
		io.WriteString(w, `{"web":{"results":[{"title":"Found by iron","url":"https://example.org/hit","description":"hit-from-the-synthetic-search-service"}]}}`)
	}))
	brave.TLS = &tls.Config{Certificates: []tls.Certificate{c}}
	brave.StartTLS()
	t.Cleanup(brave.Close)
	caFile = filepath.Join(t.TempDir(), "internet.pem")
	must(t, os.WriteFile(caFile, pemBytes, 0600))
	fwd := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodConnect {
			http.Error(w, "plain http is not served", 400)
			return
		}
		dst, err := net.Dial("tcp", strings.TrimPrefix(brave.URL, "https://"))
		if err != nil {
			http.Error(w, err.Error(), 502)
			return
		}
		conn, _, _ := w.(http.Hijacker).Hijack()
		conn.Write([]byte("HTTP/1.1 200 OK\r\n\r\n"))
		go func() { io.Copy(dst, conn); dst.Close() }()
		go func() { io.Copy(conn, dst); conn.Close() }()
	}))
	t.Cleanup(fwd.Close)
	return fwd.URL, caFile
}

// fakeModel is a model that searches once when it is offered a search tool
// and then repeats what the search returned. It records every request it
// gets, and checks Pi's environment while a request is in flight.
type fakeModel struct {
	mu       sync.Mutex
	requests []string
	pid      atomic.Int64
	environ  []string
}

func (m *fakeModel) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	b, _ := io.ReadAll(r.Body)
	var body struct {
		Tools []struct {
			Function struct{ Name string } `json:"function"`
		} `json:"tools"`
		Messages []struct {
			Role    string `json:"role"`
			Content any    `json:"content"`
		} `json:"messages"`
	}
	_ = json.Unmarshal(b, &body)
	m.mu.Lock()
	m.requests = append(m.requests, string(b))
	if pid := m.pid.Load(); pid != 0 {
		if env, err := os.ReadFile(fmt.Sprintf("/proc/%d/environ", pid)); err == nil {
			m.environ = append(m.environ, string(env))
		}
	}
	m.mu.Unlock()
	searches, result := false, ""
	for _, tool := range body.Tools {
		searches = searches || tool.Function.Name == "web_search"
	}
	for _, msg := range body.Messages {
		if msg.Role == "tool" {
			result = fmt.Sprint(msg.Content)
		}
	}
	w.Header().Set("Content-Type", "text/event-stream")
	send := func(delta any, finish any) {
		c, _ := json.Marshal(map[string]any{"id": "lab", "object": "chat.completion.chunk", "created": 0, "model": "fake", "choices": []any{map[string]any{"index": 0, "delta": delta, "finish_reason": finish}}})
		fmt.Fprintf(w, "data: %s\n\n", c)
	}
	switch {
	case result != "":
		send(map[string]string{"role": "assistant", "content": "SEARCH-ANSWER: " + strings.ReplaceAll(result, "\n", " ")}, nil)
		send(map[string]any{}, "stop")
	case searches:
		send(map[string]any{"role": "assistant", "tool_calls": []any{map[string]any{"index": 0, "id": "call1", "type": "function", "function": map[string]string{"name": "web_search", "arguments": `{"query":"open habitat"}`}}}}, nil)
		send(map[string]any{}, "tool_calls")
	default:
		send(map[string]string{"role": "assistant", "content": "NO-SEARCH-TOOL"}, nil)
		send(map[string]any{}, "stop")
	}
	fmt.Fprint(w, "data: [DONE]\n\n")
}

// person is one person's account for the lab: a home with Pi's configuration
// for the synthetic model.
type person struct {
	name, home string
	web        *daemon.WebSearch
}

func newPerson(t *testing.T, name, modelURL string) *person {
	home := filepath.Join(t.TempDir(), name)
	for _, d := range []string{filepath.Join(home, ".pi", "agent"), filepath.Join(home, "src", "work")} {
		must(t, os.MkdirAll(d, 0700))
	}
	models, _ := json.Marshal(map[string]any{"providers": map[string]any{"fixture": map[string]any{"baseUrl": modelURL + "/v1", "api": "openai-completions", "apiKey": "synthetic", "authHeader": true, "models": []any{map[string]any{"id": "fake", "name": "Fake", "reasoning": false, "input": []string{"text"}}}}}})
	must(t, os.WriteFile(filepath.Join(home, ".pi", "agent", "models.json"), models, 0600))
	return &person{name: name, home: home, web: daemon.NewWebSearchWithFixture(transport.Config{Home: home}, func(*http.Request) bool { return true }, nil, nil, "")}
}

// pi runs real Pi for the person, as a browser conversation does (cli.js and
// the extension by path) or as a Taskfleet worker does (the agent-bin launcher
// and its own extension list), and returns what it printed.
func (p *person) pi(t *testing.T, rt, runDir string, worker bool, model *fakeModel) string {
	t.Helper()
	cwd := filepath.Join(p.home, "src", "work")
	var cmd *exec.Cmd
	if worker {
		cmd = exec.Command(filepath.Join(rt, "agent-bin", "pi"), "-p", "Search the web for open habitat.", "--provider", "fixture", "--model", "fake", "--thinking", "off", "--no-session", "--no-approve")
	} else {
		cmd = exec.Command(filepath.Join(rt, "bin", "node"), filepath.Join(rt, "node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js"), "-p", "Search the web for open habitat.", "--provider", "fixture", "--model", "fake", "--thinking", "off", "--no-session", "--no-approve", "--extension", filepath.Join(rt, "web-search", "extension.mjs"))
	}
	// An agent's ordinary environment: no proxy, no key. Only where iron's
	// published files are is told, because the sandbox's runtime directory
	// is not /run/open-habitat-iron here.
	cmd.Env = []string{"HOME=" + p.home, "PATH=/usr/bin:/bin", "PI_OFFLINE=1", "OH_IRON_RUN_DIR=" + runDir}
	cmd.Dir = cwd
	var out bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &out
	must(t, cmd.Start())
	model.pid.Store(int64(cmd.Process.Pid))
	done := make(chan error, 1)
	go func() { done <- cmd.Wait() }()
	select {
	case err := <-done:
		if err != nil {
			t.Logf("pi exited: %v", err)
		}
	case <-time.After(90 * time.Second):
		cmd.Process.Kill()
		t.Fatalf("Pi did not finish:\n%s", out.String())
	}
	model.pid.Store(0)
	return out.String()
}

// leaks lists where the key is in the person's home tree.
func leaks(t *testing.T, root, secret string) []string {
	var found []string
	must(t, filepath.Walk(root, func(path string, info os.FileInfo, err error) error {
		if err != nil || !info.Mode().IsRegular() {
			return nil
		}
		if b, err := os.ReadFile(path); err == nil && bytes.Contains(b, []byte(secret)) {
			found = append(found, path)
		}
		return nil
	}))
	return found
}

func TestWebSearchBehindIronUnderSystemd(t *testing.T) {
	binary, ironBin, rt := os.Getenv("OH_BINARY"), os.Getenv("OH_IRON_BINARY"), os.Getenv("OH_CORE_RUNTIME")
	if os.Getenv("OH_WEB_SEARCH_LAB") != "1" || binary == "" || ironBin == "" || rt == "" {
		t.Skip("scripts/test-web-search-iron.sh runs this lab")
	}
	n := &internet{}
	forwarder, internetCA := syntheticInternet(t, n)
	model := &fakeModel{}
	modelServer := httptest.NewServer(model)
	t.Cleanup(modelServer.Close)

	// The unit: the product binary's own `iron exec` with the pinned
	// iron-proxy beside it, in the service's sandbox. systemd gives it the
	// state and runtime directories, as the installed unit does. A user
	// manager cannot set the capability bound, PrivateDevices or
	// ProtectKernelModules, so those lines of the installed unit are not
	// here; verify-release.sh pins them.
	bin := t.TempDir()
	for src, name := range map[string]string{binary: "open-habitat", ironBin: "iron-proxy"} {
		b, err := os.ReadFile(src)
		must(t, err)
		must(t, os.WriteFile(filepath.Join(bin, name), b, 0755))
	}
	unit := fmt.Sprintf("ohlab-iron-%d", time.Now().UnixNano()%1e9)
	logFile := filepath.Join(t.TempDir(), "iron.log")
	runUser, err := exec.Command("systemd-run", "--user", "--quiet", "--unit="+unit, "--collect",
		"-p", "NoNewPrivileges=yes", "-p", "ProtectSystem=strict", "-p", "PrivateTmp=yes",
		"-p", "ProtectKernelTunables=yes", "-p", "ProtectControlGroups=yes", "-p", "RestrictSUIDSGID=yes",
		"-p", "LockPersonality=yes", "-p", "RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6", "-p", "UMask=0077",
		"-p", "StateDirectory="+unit, "-p", "StateDirectoryMode=0700", "-p", "RuntimeDirectory="+unit, "-p", "RuntimeDirectoryMode=0755",
		"-p", "Restart=on-failure", "-p", "RestartSec=2", "-p", "StandardOutput=append:"+logFile, "-p", "StandardError=append:"+logFile,
		"--setenv=HTTPS_PROXY="+forwarder, "--setenv=SSL_CERT_FILE="+internetCA, "--setenv=IRON_PROXY_UPSTREAM_DENY_CIDRS=169.254.169.254/32",
		filepath.Join(bin, "open-habitat"), "iron", "exec").CombinedOutput()
	if err != nil {
		t.Fatalf("systemd-run: %v\n%s", err, runUser)
	}
	state := filepath.Join(os.Getenv("HOME"), ".local", "state", unit)
	run := filepath.Join(os.Getenv("XDG_RUNTIME_DIR"), unit)
	t.Cleanup(func() {
		_ = exec.Command("systemctl", "--user", "stop", unit+".service").Run()
		if strings.Contains(state, "/ohlab-iron-") {
			os.RemoveAll(state)
		}
		if t.Failed() {
			b, _ := os.ReadFile(logFile)
			t.Logf("iron log:\n%s", b)
		}
	})
	store := ironproxy.NewStore(filepath.Join(state, "iron"))
	for i := 0; !store.Ready(); i++ {
		if i > 100 {
			out, _ := exec.Command("systemctl", "--user", "status", unit+".service", "--no-pager").CombinedOutput()
			b, _ := os.ReadFile(logFile)
			t.Fatalf("iron did not start under systemd:\n%s\n%s", out, b)
		}
		time.Sleep(100 * time.Millisecond)
	}
	// What the service published is world-readable; what it keeps is not.
	for _, f := range []string{"ca.crt", "proxy"} {
		st, err := os.Stat(filepath.Join(run, f))
		must(t, err)
		if st.Mode().Perm() != 0644 {
			t.Fatalf("%s is %v", f, st.Mode())
		}
	}
	for _, f := range []string{"ca.key", "management-token", "config.yaml"} {
		st, err := os.Stat(filepath.Join(state, "iron", f))
		must(t, err)
		if st.Mode().Perm()&0077 != 0 {
			t.Fatalf("%s is %v", f, st.Mode())
		}
	}

	ctx := context.Background()
	alice, bob := newPerson(t, "alice", modelServer.URL), newPerson(t, "bob", modelServer.URL)

	// The gateway's part of saving alice's key, then her daemon's.
	token, err := store.Token(ctx, aliceID)
	must(t, err)
	must(t, store.SetOwn(ctx, aliceID, realKey))
	if got, err := alice.web.GiveKey(token, "brave", realKey[len(realKey)-4:], "own"); err != nil || got != "saved" {
		t.Fatalf("daemon gift: %q %v", got, err)
	}
	// bob has a token and no key behind it.
	bobToken, err := store.Token(ctx, bobID)
	must(t, err)
	if _, err = bob.web.GiveKey(bobToken, "brave", "Zz99", "site"); err != nil {
		t.Fatal(err)
	}

	for _, worker := range []bool{false, true} {
		kind := map[bool]string{false: "conversation", true: "worker"}[worker]
		out := alice.pi(t, rt, run, worker, model)
		if !strings.Contains(out, "SEARCH-ANSWER") || !strings.Contains(out, "hit-from-the-synthetic-search-service") {
			t.Fatalf("alice's %s search did not return results:\n%s", kind, out)
		}
		seen := n.take()
		if len(seen) != 1 || seen[0].host != ironproxy.SearchHost || seen[0].token != realKey {
			t.Fatalf("the search service saw %v in alice's %s search", seen, kind)
		}
		t.Logf("alice's %s searched: the service saw her real key; Pi held token %s", kind, token)
	}
	// No real key in the person's home, environment, conversation or output,
	// nor in iron's log; her token is all she holds.
	if f := leaks(t, alice.home, realKey); len(f) != 0 {
		t.Fatalf("the key is in %v", f)
	}
	b, _ := os.ReadFile(filepath.Join(alice.home, ".config", "web-search", "key.json"))
	if !strings.Contains(string(b), token) {
		t.Fatalf("key file: %s", b)
	}
	model.mu.Lock()
	if len(model.environ) == 0 {
		t.Fatal("Pi's environment was never read")
	}
	for _, env := range model.environ {
		if strings.Contains(env, realKey) || strings.Contains(strings.ToLower(env), "proxy") {
			t.Fatal("Pi's environment holds the key or a proxy setting")
		}
	}
	for _, r := range model.requests {
		if strings.Contains(r, realKey) {
			t.Fatal("the key reached the conversation")
		}
	}
	model.mu.Unlock()
	if logs, _ := os.ReadFile(logFile); bytes.Contains(logs, []byte(realKey)) {
		t.Fatal("the key is in iron's log")
	}

	// Another person's token does not reach alice's key: bob's search
	// reaches the service with his own token, which it refuses.
	out := bob.pi(t, rt, run, false, model)
	seen := n.take()
	if len(seen) != 1 || seen[0].token != bobToken || strings.Contains(out, "hit-from-the-synthetic-search-service") {
		t.Fatalf("bob's search: %v\n%s", seen, out)
	}
	t.Logf("bob's search reached the service with his own token %s, not alice's key", bobToken)

	// Removing the key stops searching cleanly: the daemon removes the file,
	// the gateway revokes the token, and the model is offered no search.
	must(t, os.Remove(filepath.Join(alice.home, ".config", "web-search", "key.json")))
	must(t, store.Revoke(ctx, aliceID))
	out = alice.pi(t, rt, run, false, model)
	if !strings.Contains(out, "NO-SEARCH-TOOL") || len(n.take()) != 0 {
		t.Fatalf("a search after removal:\n%s", out)
	}
	// The old token is useless even if kept.
	must(t, os.WriteFile(filepath.Join(alice.home, ".config", "web-search", "key.json"), []byte(fmt.Sprintf(`{"api_key":%q,"backend":"brave","source":"own","suffix":"Qx42"}`, token)), 0600))
	alice.pi(t, rt, run, false, model)
	if seen := n.take(); len(seen) != 1 || seen[0].token != token {
		t.Fatalf("a revoked token reached the service as %v", seen)
	}
}

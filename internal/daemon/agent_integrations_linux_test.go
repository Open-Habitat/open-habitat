//go:build linux

package daemon

import (
	"context"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestAgentCredentialsAndIntegrationRoutes(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("agent listener requires an unprivileged UID")
	}
	home := t.TempDir()
	t.Setenv("HOME", home)
	// Exercise both proxy states without consulting the test host's service.
	run := t.TempDir()
	old := ironRunDir
	ironRunDir = run
	t.Cleanup(func() { ironRunDir = old })
	// Route/peer checks must not race an SDK subprocess against HTTP deadlines.
	// An invalid native configuration makes valid credential requests fail closed
	// synchronously; TestPiCredentialsNative covers successful adapter operations.
	p := &PiDevice{Home: home}
	catalog := integrations.New(integrations.Env{Home: home}, nil, nil)
	dir, err := os.MkdirTemp("/var/tmp", "agent-credentials-")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(dir)
	socket := filepath.Join(dir, "agent.sock")
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: socket, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	cfg := transport.Config{UID: os.Geteuid(), Home: home, Socket: filepath.Join(dir, "daemon.sock"), Provider: "github", Subject: "42"}
	h := fixtureAgentHandlerAtFence(filepath.Join(t.TempDir(), "upgrade-closed"), cfg, nil, "test", "", p, catalog)
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() { done <- transport.ServeAgent(ctx, ln, cfg, h) }()
	defer func() {
		cancel()
		if err := <-done; err != nil {
			t.Error(err)
		}
	}()
	tr := &http.Transport{DialContext: func(context.Context, string, string) (net.Conn, error) { return net.Dial("unix", socket) }}
	defer tr.CloseIdleConnections()
	client := &http.Client{Transport: tr, Timeout: 16 * time.Second}
	secret := "sk-" + strings.Repeat("z", 24) + "abcd"
	call := func(method, path, body string, want int) []byte {
		t.Helper()
		req, _ := http.NewRequest(method, "http://unix"+path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Agent-Host-Session", strings.Repeat("A", 43))
		res, err := client.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		raw, _ := io.ReadAll(res.Body)
		if res.StatusCode != want || strings.Contains(string(raw), secret) {
			t.Fatalf("%s %s: %d %s", method, path, res.StatusCode, raw)
		}
		return raw
	}
	for _, path := range []string{AgentIntegrationLoginPath, AgentIntegrationApprovalPath, AgentPiLoginPath, AgentClaudeLoginPath, AgentIntegrationsPath, AgentIntegrationAccountsPath, AgentGiteaPath, AgentGitLabPath, integrations.AgentMailInboxesPath, integrations.AgentMailFoldersPath, AgentCredentialsPath, AgentCredentialsPath + "/openai", AgentCredentialsPath + "/anthropic", AgentCredentialsPath + "/deepseek"} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != 403 {
			t.Fatal("unguarded", path)
		}
	}
	call("GET", AgentIntegrationsPath, "", 200)
	for _, path := range []string{integrations.AgentMailInboxesPath, integrations.AgentMailFoldersPath} {
		call("GET", path, "", 200)
		call("GET", path+"?address=other@example.test", "", 400)
		call("GET", path, "{}", 400)
	}
	call("POST", AgentIntegrationAccountsPath, `{"action":"password","provider":"unknown","address":"a@example.test","password":"secret"}`, 400)
	call("GET", AgentIntegrationsPath+"?uid=0", "", 400)
	call("GET", AgentIntegrationsPath, `{}`, 400)
	call("GET", AgentIntegrationLoginPath, "", 200)
	call("GET", AgentPiLoginPath+"?attempt_id="+strings.Repeat("0", 32), "", 404)
	call("GET", AgentClaudeLoginPath, "", 200)
	for _, path := range []string{"/api/v1/integrations/accounts", "/api/v1/pi/credentials", "/internal/v1/provision"} {
		call("POST", path, `{}`, 404)
	}
	call("POST", AgentCredentialsPath, `{"provider":"openai","key":"`+secret+`","uid":0}`, 400)
	call("POST", AgentCredentialsPath, `{"provider":"openai","key":"`+secret+`"}`, 503)
	call("GET", AgentCredentialsPath+"?uid=0", "", 400)
	call("GET", AgentCredentialsPath, `{}`, 400)
	call("GET", AgentCredentialsPath, "", 503)
	call("POST", AgentCredentialsPath, `{"provider":"deepseek","key":"`+secret+`"}`, 503)
	call("POST", AgentCredentialsPath, `{"provider":"google","key":"`+secret+`"}`, 400)
	call("POST", AgentCredentialsPath, `{"provider":"google","key":"AQ.`+strings.Repeat("a", 40)+`"}`, 503)
	call("DELETE", AgentCredentialsPath+"/google-vertex", "", 404)
	for _, provider := range piKeyProviders {
		call("DELETE", AgentCredentialsPath+"/"+provider, "", 503)
	}
	// While iron serves model keys only Settings may change both stores.
	for _, name := range []string{"proxy", "ca.crt"} {
		if err := os.WriteFile(filepath.Join(run, name), []byte("x\n"), 0o644); err != nil {
			t.Fatal(err)
		}
		if name == "proxy" {
			call("POST", AgentCredentialsPath, `{"provider":"openai","key":"`+secret+`"}`, 503) // not yet complete
		}
	}
	for _, provider := range []string{"openai", "anthropic", "deepseek"} {
		raw := call("POST", AgentCredentialsPath, `{"provider":"`+provider+`","key":"`+secret+`"}`, 409)
		if !strings.Contains(string(raw), KeyKeptByProxyCode) {
			t.Fatal("refusal does not name its code", provider, string(raw))
		}
	}
	call("POST", AgentCredentialsPath, `{"provider":"google","key":"AQ.`+strings.Repeat("a", 40)+`"}`, 409)
	call("POST", AgentCredentialsPath, `{"provider":"openai","key":"short"}`, 400)
	call("POST", AgentCredentialsPath, `{"provider":"xai","key":"xai-synthetic-12345"}`, 409)
	call("DELETE", AgentCredentialsPath+"/openai", "", 409)
	call("DELETE", AgentCredentialsPath+"/xai", "", 409)
	if _, err := os.Stat(filepath.Join(home, ".pi")); !os.IsNotExist(err) {
		t.Fatal("unavailable native backend wrote credentials", err)
	}
}

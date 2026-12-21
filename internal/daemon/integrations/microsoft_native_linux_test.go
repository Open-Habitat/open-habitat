//go:build linux

package integrations

import (
	"bufio"
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"fmt"
	"golang.org/x/sys/unix"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestMicrosoftNativeSetupFailure(t *testing.T) {
	for _, tc := range []struct{ name, reply, phase, failure string }{
		{"old helper", `{"success":false,"reason":"native_failed"}`, "outlook_adapter", "microsoft_setup_failed"},
		{"consent", `{"success":false,"reason":"refresh_failed","entra_code":65001}`, "outlook_refresh", "consent_required"},
		{"wrong organisation", `{"success":false,"reason":"refresh_failed","entra_code":50020}`, "outlook_refresh", "not_in_organisation"},
		{"unknown refusal", `{"success":false,"reason":"refresh_failed","entra_code":12345}`, "outlook_refresh", "microsoft_setup_failed"},
		{"identity scope", `{"success":false,"reason":"missing_scopes"}`, "outlook_refresh_scope", "microsoft_identity_permission_missing"},
		{"cache", `{"success":false,"reason":"cache_failed"}`, "outlook_cache", "microsoft_setup_failed"},
		{"arbitrary output", `synthetic-private-output`, "outlook_adapter", "microsoft_setup_failed"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			env := microsoftEnv(t)
			adapter := filepath.Join(t.TempDir(), "adapter")
			if err := os.WriteFile(adapter, []byte("#!/bin/sh\ncat >/dev/null\nprintf '%s' '"+tc.reply+"'\nexit 1\n"), 0700); err != nil {
				t.Fatal(err)
			}
			env.Config.Tools["microsoft-native"] = adapter
			m := syntheticMicrosoft(t, "person@example.test", "")
			l := msLogin(t, m, env, "")
			name, err := l.Wait(context.Background())
			var phase loginPhaseError
			if name != "" || !errors.As(err, &phase) || phase.phase != tc.phase || loginFailure(err) != tc.failure {
				t.Fatalf("got name %q, phase %q and failure %q", name, phase.phase, loginFailure(err))
			}
			if tc.failure == "consent_required" {
				var consent ConsentRequired
				if !errors.As(err, &consent) || consent.URL != microsoftConsent(l.app, l.level).URL {
					t.Fatal("missing consent link for the selected organisation and level")
				}
			}
			if accounts, err := m.Accounts(env); err != nil || len(accounts) != 0 {
				t.Fatal("failed setup published a connection", err)
			}
		})
	}
}

// Real sealed interpreter/modules and pinned rclone, synthetic Entra/Graph only.
// The fixture shim injects MSAL's network seam; production has no endpoint knob.
func TestMicrosoftSingleGrantNativeRuntime(t *testing.T) {
	runtime, rclone := os.Getenv("OH_TEST_MICROSOFT_RUNTIME"), os.Getenv("OH_TEST_RCLONE")
	if runtime == "" || rclone == "" {
		t.Skip("requires sealed Microsoft runtime with test fixtures and pinned rclone")
	}
	env := microsoftEnv(t)
	adapter := filepath.Join(t.TempDir(), "import")
	script := fmt.Sprintf("#!/bin/sh\nexec %q --experimental-test-module-mocks --import %q %q \"$@\"\n",
		filepath.Join(runtime, "bin/node"), filepath.Join(runtime, "microsoft-import-fixture.mjs"), filepath.Join(runtime, "microsoft-native-cli.mjs"))
	if err := os.WriteFile(adapter, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	env.Config.Tools["microsoft-native"] = adapter
	env.Config.Tools["ms-365-mcp-server"] = filepath.Join(runtime, "bin/ms-365-mcp-server")
	m := syntheticMicrosoft(t, "person@example.test", "")
	base := m.client.Transport
	codes := 0
	m.client.Transport = dropboxTransport(func(r *http.Request) (*http.Response, error) {
		if strings.HasSuffix(r.URL.Path, "/devicecode") {
			codes++
			_ = r.ParseForm()
			// One request for whatever the tenant consented to.
			if r.Form.Get("scope") != microsoftRequest {
				t.Error("device code scope", r.Form.Get("scope"))
			}
		}
		return base.RoundTrip(r)
	})
	l := msLogin(t, m, env, "")
	address, err := l.WaitWithPrompt(context.Background(), func(Prompt) error { t.Error("second device code requested"); return ToolFailed })
	if err != nil || codes != 1 {
		t.Fatal("single grant native import", err, codes)
	}
	if err := l.Commit(context.Background(), address); err != nil {
		t.Fatal(err)
	}
	// The actual MCP library must reload the adapter's encrypted account.
	cmd, _ := microsoftMCPCommand(env, l.app, microsoftMCPDir+"/"+address, l.allowed, microsoftPin{home: l.home}, "--list-accounts")
	data, err := env.run(context.Background(), cmd, nil)
	var accounts struct {
		Accounts []struct {
			ID string `json:"id"`
		} `json:"accounts"`
	}
	if err != nil || address != testName || l.home != testHome || json.Unmarshal(data, &accounts) != nil || len(accounts.Accounts) != 1 || accounts.Accounts[0].ID != testHome {
		t.Fatal("native MCP reload under the home-account pin", address, l.home, string(data), err)
	}
	// The real adapter takes the daemon's verify request: an address without
	// a store is refused before any network, a request it rejects would not be.
	env.Config.Tools["microsoft-native"] = filepath.Join(runtime, "bin/microsoft-native")
	if state, _ := microsoftVerify(context.Background(), env, "nobody@example.test~"+testTenant, true); state != "refused" {
		t.Fatal("native verify protocol", state)
	}
	env.Config.Tools["microsoft-native"] = adapter
	// A sign-in syncs nothing; the roots an earlier release synced carry
	// the rclone grant refreshed below.
	earlierRoots(t, m, env, address, LevelFull, earlierFullGrant)

	// rclone refreshes from the catalog's config. Both OAuth and Graph are
	// loopback-only fixtures; a CONNECT proxy never forwards to the Internet.
	var refreshes atomic.Int32
	tokenServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		if r.Form.Get("grant_type") != "refresh_token" || r.Form.Get("refresh_token") != "refresh-secret" {
			t.Error("rclone did not reload native refresh state")
		}
		refreshes.Add(1)
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"access_token":"rotated-files-access","refresh_token":"rotated-files-refresh","token_type":"Bearer","expires_in":3600}`)
	}))
	defer tokenServer.Close()
	_, cert := syntheticTLS(t, t.TempDir())
	proxy := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "CONNECT" || r.Host != "graph.microsoft.com:443" {
			t.Error("unexpected network destination")
			w.WriteHeader(502)
			return
		}
		conn, _, err := w.(http.Hijacker).Hijack()
		if err != nil {
			return
		}
		defer conn.Close()
		conn.SetDeadline(time.Now().Add(10 * time.Second))
		fmt.Fprint(conn, "HTTP/1.1 200 Connection established\r\n\r\n")
		secure := tls.Server(conn, &tls.Config{Certificates: []tls.Certificate{cert}})
		reader := bufio.NewReader(secure)
		for {
			req, err := http.ReadRequest(reader)
			if err != nil {
				return
			}
			req.Body.Close()
			if req.Header.Get("Authorization") != "Bearer rotated-files-access" {
				t.Error("rclone did not use refreshed token")
			}
			body := `{"id":"drive","driveType":"business","quota":{"total":10000,"used":100,"remaining":9900}}`
			fmt.Fprintf(secure, "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: %d\r\n\r\n%s", len(body), body)
		}
	}))
	defer proxy.Close()
	fd, err := openHomeDir(env.Home, false, splitPath(microsoftDir)...)
	if err != nil {
		t.Fatal(err)
	}
	// Expire only the access token, exactly as time would; keep the original
	// native refresh token and all discovered remote fields.
	var config string
	original, err := os.ReadFile(filepath.Join(env.Home, microsoftDir, address+".conf"))
	if err != nil {
		t.Fatal(err)
	}
	config = string(original)
	var tok map[string]any
	var section, tokenLine string
	for _, line := range strings.Split(config, "\n") {
		if strings.HasPrefix(line, "[") {
			section = line
		}
		if section == "["+microsoftAccount+"]" && strings.HasPrefix(line, "token = ") {
			tokenLine = line
			if err := json.Unmarshal([]byte(strings.TrimPrefix(line, "token = ")), &tok); err != nil {
				t.Fatal(err)
			}
			break
		}
	}
	if tok == nil || tok["refresh_token"] != "refresh-secret" {
		t.Fatal("discovery did not write the expected native rclone refresh token")
	}
	tok["expiry"] = "2000-01-01T00:00:00Z"
	expired, err := json.Marshal(tok)
	if err != nil {
		t.Fatal(err)
	}
	// Preserve every other field and remote. Remarshalling the old token
	// would reorder its keys, so it would not match discovery's original line.
	config = strings.Replace(config, tokenLine, "token = "+string(expired), 1)
	if err := writeFileAt(fd, address+".conf", []byte(config), 0600); err != nil {
		t.Fatal(err)
	}
	// fd is intentionally closed before native rclone's atomic replacement.
	unix.Close(fd)
	env.Config.Tools["rclone"] = rclone
	cmd, _ = microsoftCommand(env, address, "about", "onedrive:", "--json", "--onedrive-token-url", tokenServer.URL, "--onedrive-root-folder-id", "root", "--no-check-certificate")
	cmd.Env = []string{"HTTPS_PROXY=" + proxy.URL, "HTTP_PROXY=" + proxy.URL, "NO_PROXY=127.0.0.1"}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	data, err = env.run(ctx, cmd, nil)
	if err != nil || !strings.Contains(string(data), `"total"`) || refreshes.Load() != 1 {
		t.Fatal("native rclone refresh", err, refreshes.Load())
	}
	reloaded, err := os.ReadFile(filepath.Join(env.Home, microsoftDir, address+".conf"))
	if err != nil || !strings.Contains(string(reloaded), "rotated-files-refresh") {
		t.Fatal("rclone did not persist rotated native token", err)
	}
}

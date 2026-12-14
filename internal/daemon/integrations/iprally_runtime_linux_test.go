//go:build linux

package integrations

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

// Exercise Pi's actual RPC sign-in, discovery, registration, PKCE exchange
// and refresh. Only the local synthetic provider sees these requests.
func TestPiOAuthBuiltRuntimeIPRallyRegistration(t *testing.T) {
	pi := os.Getenv("OH_INTEGRATIONS_PI")
	if pi == "" {
		t.Skip("set OH_INTEGRATIONS_PI to the built profile's bin/pi")
	}
	const clientID = "synthetic-registered-client"
	var mu sync.Mutex
	var registered, challenge string
	var rejects, registrations, exchanges, refreshes int
	failRegistration := false
	var server *httptest.Server
	var authorize string
	server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		send := func(body any) { _ = json.NewEncoder(w).Encode(body) }
		switch r.URL.Path {
		case "/.well-known/oauth-protected-resource/mcp":
			send(map[string]any{"resource": server.URL + "/mcp", "authorization_servers": []string{server.URL}, "scopes_supported": []string{"offline_access"}})
		case "/.well-known/oauth-authorization-server":
			send(map[string]any{
				"issuer": server.URL, "authorization_endpoint": authorize, "token_endpoint": server.URL + "/token", "registration_endpoint": server.URL + "/register",
				"response_types_supported": []string{"code"}, "code_challenge_methods_supported": []string{"S256"}, "token_endpoint_auth_methods_supported": []string{"none"},
				"client_id_metadata_document_supported": true,
			})
		case "/register":
			if failRegistration {
				w.WriteHeader(http.StatusBadRequest)
				send(map[string]string{"error": "invalid_client_metadata"})
				return
			}
			var metadata struct {
				Name      string   `json:"client_name"`
				Redirects []string `json:"redirect_uris"`
				Method    string   `json:"token_endpoint_auth_method"`
			}
			if r.Method != "POST" || json.NewDecoder(r.Body).Decode(&metadata) != nil || metadata.Name != "pi" || metadata.Method != "none" || len(metadata.Redirects) != 1 {
				t.Error("unexpected client registration metadata")
				w.WriteHeader(400)
				return
			}
			registrations++
			registered = metadata.Redirects[0]
			w.WriteHeader(http.StatusCreated)
			send(map[string]any{"client_id": clientID, "redirect_uris": metadata.Redirects, "token_endpoint_auth_method": "none"})
		case "/authorize":
			q := r.URL.Query()
			if q.Get("client_id") != clientID || registered == "" || q.Get("redirect_uri") != registered {
				rejects++
				w.WriteHeader(400)
				send(map[string]string{"error": "invalid_request", "error_description": "Unknown client"})
				return
			}
			challenge = q.Get("code_challenge")
			q = url.Values{"state": {q.Get("state")}, "code": {"synthetic-code"}}
			w.Header().Set("Location", registered+"?"+q.Encode())
			w.WriteHeader(http.StatusFound)
		case "/token":
			_ = r.ParseForm()
			valid := r.Form.Get("client_id") == clientID && r.Form.Get("resource") == server.URL+"/mcp"
			switch r.Form.Get("grant_type") {
			case "authorization_code":
				proof := sha256.Sum256([]byte(r.Form.Get("code_verifier")))
				valid = valid && r.Form.Get("code") == "synthetic-code" && r.Form.Get("redirect_uri") == registered && base64.RawURLEncoding.EncodeToString(proof[:]) == challenge
				exchanges++
			case "refresh_token":
				valid = valid && r.Form.Get("refresh_token") == "synthetic-refresh"
				refreshes++
			default:
				valid = false
			}
			if !valid {
				t.Error("unexpected token request")
				w.WriteHeader(400)
				send(map[string]string{"error": "invalid_grant"})
				return
			}
			send(map[string]any{"access_token": "synthetic-access", "refresh_token": "synthetic-refresh", "token_type": "Bearer", "expires_in": 3600})
		case "/mcp":
			if r.Header.Get("Authorization") == "Bearer synthetic-access" {
				if r.Method != "POST" {
					w.WriteHeader(http.StatusMethodNotAllowed)
					return
				}
				var req struct {
					ID     json.RawMessage `json:"id"`
					Method string          `json:"method"`
					Params struct {
						ProtocolVersion string `json:"protocolVersion"`
					} `json:"params"`
				}
				_ = json.NewDecoder(r.Body).Decode(&req)
				result := map[string]any{"tools": []any{}}
				switch req.Method {
				case "initialize":
					result = map[string]any{"protocolVersion": req.Params.ProtocolVersion, "capabilities": map[string]any{"tools": map[string]any{}}, "serverInfo": map[string]string{"name": "fixture", "version": "1"}}
				case "notifications/initialized":
					w.WriteHeader(http.StatusAccepted)
					return
				case "tools/list":
				default:
					w.WriteHeader(http.StatusBadRequest)
					return
				}
				send(map[string]any{"jsonrpc": "2.0", "id": req.ID, "result": result})
				return
			}
			w.Header().Set("WWW-Authenticate", `Bearer resource_metadata="`+server.URL+`/.well-known/oauth-protected-resource/mcp"`)
			w.WriteHeader(http.StatusUnauthorized)
			send(map[string]string{"error": "unauthorized"})
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()
	// Habitat requires HTTPS on the authorization URL (and does not fetch it).
	// Simulate the browser on the same local fixture over its HTTP transport.
	authorize = "https" + strings.TrimPrefix(server.URL, "http") + "/authorize"
	m := *iprallyMCP
	m.url, m.authorize = server.URL+"/mcp", authorize
	home := newHome(t)
	dir := filepath.Join(home, ".pi", "agent")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	config := filepath.Join(dir, "mcp.json")
	legacy := map[string]any{"mcpServers": map[string]any{m.base: map[string]any{"url": m.url, "oauth": map[string]any{"scope": m.read}}}}
	data, _ := json.Marshal(legacy)
	if err := os.WriteFile(config, data, 0600); err != nil {
		t.Fatal(err)
	}
	env := Env{Home: home, FixtureTools: true, Config: Config{Tools: map[string]string{"pi": pi}}}
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()
	prompt := func(login Login) (Prompt, *url.URL) {
		t.Helper()
		p, err := login.Prompt(ctx)
		if err != nil || !validPrompt(PastedRedirect, p) {
			t.Fatalf("no browser step from pinned Pi: %v", err)
		}
		u, _ := url.Parse(p.AuthorizationURL)
		if u.Query().Get("scope") != m.read || u.Query().Get("resource") != m.url || u.Query().Get("code_challenge_method") != "S256" {
			t.Fatal("unexpected authorization scope, resource or PKCE method")
		}
		return p, u
	}
	browser := func(u *url.URL, status int) string {
		t.Helper()
		httpClient := server.Client()
		httpClient.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
		res, err := httpClient.Get(server.URL + "/authorize?" + u.RawQuery)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		if res.StatusCode != status {
			t.Fatalf("fixture authorize returned %d; want %d (client %q)", res.StatusCode, status, u.Query().Get("client_id"))
		}
		return res.Header.Get("Location")
	}
	old, err := startPiOAuth(ctx, env, m.base, authorize, false)
	if err != nil {
		t.Fatal(err)
	}
	defer old.Cancel()
	p, u := prompt(old)
	if !strings.HasPrefix(u.Query().Get("client_id"), "https://pi.dev/oauth/") || !strings.Contains(p.RedirectPrefix, "/callback/") {
		t.Fatal("baseline did not choose the metadata document and its server-specific path")
	}
	browser(u, http.StatusBadRequest)
	old.Cancel()
	key := "mcp__" + m.base + "|" + m.url
	state := readJSON(t, filepath.Join(dir, "mcp-auth.json"))
	if !strings.Contains(string(state[key]), `"codeVerifier"`) || strings.Contains(string(state[key]), `"clientInformation"`) {
		t.Fatal("failed metadata sign-in did not leave the expected native pending state")
	}

	// Retry through the ordinary reconnect path, without logout or editing
	// the pending state. Cancel once to verify that Pi can reuse its client.
	start := func() Login {
		t.Helper()
		l, err := m.startLogin(ctx, env, m.base, "")
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(l.Cancel)
		return l
	}
	mu.Lock()
	failRegistration = true
	mu.Unlock()
	failed := start()
	if _, err := failed.Prompt(ctx); !errors.Is(err, AuthorizationUnavailable) {
		t.Fatalf("registration refusal did not fail before the browser step: %v", err)
	}
	failed.Cancel()
	mu.Lock()
	failRegistration = false
	mu.Unlock()

	first := start()
	p, u = prompt(first)
	cb, _ := url.Parse(p.RedirectPrefix)
	if u.Query().Get("client_id") != clientID || cb.Path != "/callback" || cb.Port() == "" {
		t.Fatal("normal retry did not select a dynamically registered client and loopback port")
	}
	first.Cancel()
	retry := start()
	again, u := prompt(retry)
	if again.RedirectPrefix != p.RedirectPrefix || u.Query().Get("client_id") != clientID {
		t.Fatal("Pi did not reuse the registered client and callback")
	}
	callback := browser(u, http.StatusFound)
	for _, wrong := range []string{again.RedirectPrefix + "?code=x&state=wrong", strings.Replace(callback, "/callback?", "/callback/wrong?", 1)} {
		if err := retry.Redirect(ctx, wrong); !errors.Is(err, RedirectRejected) {
			t.Fatalf("invalid callback was not rejected: %v", err)
		}
	}
	if err := retry.Redirect(ctx, callback); err != nil {
		t.Fatal(err)
	}
	if got, err := retry.Wait(ctx); got != m.base || err != nil {
		t.Fatalf("callback did not complete: %q, %v", got, err)
	}
	retry.Cancel()
	renewed := start()
	if p, err := renewed.Prompt(ctx); err != nil || !p.Completed {
		t.Fatalf("refresh did not complete without a browser step: %v", err)
	}
	if _, err := renewed.Wait(ctx); err != nil {
		t.Fatal(err)
	}
	renewed.Cancel()
	mu.Lock()
	defer mu.Unlock()
	if rejects != 1 || registrations != 1 || exchanges != 1 || refreshes != 1 {
		t.Fatalf("fixture calls: rejected=%d registered=%d exchanged=%d refreshed=%d", rejects, registrations, exchanges, refreshes)
	}
}

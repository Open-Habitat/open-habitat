package integrations

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/nativegh"
)

type heldGitHubLogin struct{}

func (heldGitHubLogin) ConnectDevice(ctx context.Context, prompt func(string)) (nativegh.CodeHostAccount, error) {
	prompt("ABCD-1234")
	<-ctx.Done()
	return nativegh.CodeHostAccount{}, ctx.Err()
}

func (heldGitHubLogin) Observe(context.Context) (nativegh.CodeHostAccount, error) {
	return nativegh.CodeHostAccount{}, nil
}

func (heldGitHubLogin) Disconnect(context.Context, [32]byte) error { return nil }

func TestGitHubDeviceRelayOwnsPromptAndCancellation(t *testing.T) {
	c := testCatalog(t, newHome(t), nil, WithGitHubCodeHost(heldGitHubLogin{}))
	routes := c.Handler(allow)
	browser := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		r.Header.Set("X-Agent-Host-Local-Passkey", "1")
		routes.ServeHTTP(w, r)
	})
	const agentLogin = "/agent/v1/integrations/login"
	agent := c.AgentHandler(allow, "", "", agentLogin, "", "")
	start := map[string]any{"action": "start", "provider": "github"}
	if code, _, raw := call(t, agent, "POST", agentLogin, ownerA, start); code != 400 {
		t.Fatalf("agent started a browser login: %d %s", code, raw)
	}
	if code, _, raw := call(t, routes, "POST", LoginPath, ownerA, start); code != 403 {
		t.Fatalf("non-passkey browser started a GitHub login: %d %s", code, raw)
	}
	code, out, raw := call(t, browser, "POST", LoginPath, ownerA, start)
	if code != 200 || out["state"] != "device_code" || out["user_code"] != "ABCD-1234" || out["verification_uri"] != nativegh.DeviceVerificationURI {
		t.Fatalf("owner did not receive the prompt: %d %s", code, raw)
	}
	if code, out, raw := call(t, browser, "GET", LoginPath+"?provider=github", ownerB, nil); code != 200 || out["state"] != "none" || out["user_code"] != nil {
		t.Fatalf("another session read the prompt: %d %s", code, raw)
	}
	if code, _, raw := call(t, browser, "POST", LoginPath, ownerB, start); code != 409 {
		t.Fatalf("another session replaced the login: %d %s", code, raw)
	}
	cancel := map[string]any{"action": "cancel", "attempt_id": out["attempt_id"]}
	if code, _, raw := call(t, browser, "DELETE", LoginPath, ownerB, cancel); code != 404 {
		t.Fatalf("another session cancelled the login: %d %s", code, raw)
	}
	if code, out, raw := call(t, browser, "DELETE", LoginPath, ownerA, cancel); code != 200 || out["state"] != "failed" || out["user_code"] != nil {
		t.Fatalf("owner failed to cancel and clear prompt: %d %s", code, raw)
	}
}

func TestOIDCGitHubConnectionCannotDisconnect(t *testing.T) {
	c := testCatalog(t, newHome(t), nil, WithGitHubCodeHost(heldGitHubLogin{}))
	r := httptest.NewRequest("DELETE", GitHubPath, strings.NewReader(`{"generation":"`+strings.Repeat("0", 64)+`"}`))
	r.Header.Set("X-Agent-Host-OIDC-Code-Host", "1")
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	c.Handler(allow).ServeHTTP(w, r)
	if w.Code != 403 {
		t.Fatalf("OIDC connection reached passkey-only disconnect: %d %s", w.Code, w.Body)
	}
}

func TestGitHubCLIRenewalUsesTheSameOwnedRelay(t *testing.T) {
	for _, cancelFirst := range []bool{false, true} {
		name := "complete"
		if cancelFirst {
			name = "cancel"
		}
		t.Run(name, func(t *testing.T) {
			approved := make(chan struct{})
			installed := make(chan struct{})
			c := testCatalog(t, newHome(t), nil, WithGitHubRenewal(true, func(ctx context.Context, repo string, _ bool, prompt func(string), commit func(func() error) error) error {
				if repo != "team/project" {
					t.Error("renewal did not keep the exact repository")
				}
				prompt("ABCD-1234")
				select {
				case <-approved:
				case <-ctx.Done():
				}
				return commit(func() error { close(installed); return nil })
			}))
			routes := c.Handler(allow)
			start := map[string]any{"action": "start", "provider": "github", "repository": "team/project"}
			const agentLogin = "/agent/v1/integrations/login"
			if code, _, _ := call(t, c.AgentHandler(allow, "", "", agentLogin, "", ""), "POST", agentLogin, ownerA, start); code != 400 {
				t.Fatal("renewal did not require a web session")
			}
			if code, _, _ := call(t, routes, "POST", LoginPath, ownerA, map[string]any{"action": "start", "provider": "github"}); code != 400 {
				t.Fatal("a site session could start a not-yet-connected CLI sign-in")
			}
			code, out, raw := call(t, routes, "POST", LoginPath, ownerA, start)
			if code != 200 || out["state"] != "device_code" || out["relogin"] != true || out["user_code"] != "ABCD-1234" {
				t.Fatalf("owner did not receive the renewal prompt: %d %s", code, raw)
			}
			if code, out, raw := call(t, routes, "GET", LoginPath+"?provider=github", ownerB, nil); code != 200 || out["state"] != "none" {
				t.Fatalf("another session read the renewal prompt: %d %s", code, raw)
			}
			if !cancelFirst {
				close(approved)
				select {
				case <-installed:
				case <-time.After(5 * time.Second):
					t.Fatal("approval did not install")
				}
			}
			code, out, raw = call(t, routes, "DELETE", LoginPath, ownerA, map[string]any{"action": "cancel", "attempt_id": out["attempt_id"]})
			want := "completed"
			if cancelFirst {
				want = "failed"
			}
			if code != 200 || out["state"] != want || out["user_code"] != nil {
				t.Fatalf("renewal not in expected state %s: %d %s", want, code, raw)
			}
			if cancelFirst {
				select {
				case <-installed:
					t.Fatal("abandoned renewal installed a credential")
				default:
				}
			}
		})
	}
}

func TestGitHubCLIReportsTheNativeSignInChanged(t *testing.T) {
	c := testCatalog(t, newHome(t), nil, WithGitHubRenewal(true, func(context.Context, string, bool, func(string), func(func() error) error) error {
		return nativegh.ErrRenewalChanged
	}))
	code, out, raw := call(t, c.Handler(allow), "POST", LoginPath, ownerA, map[string]any{"action": "start", "provider": "github", "repository": "team/project"})
	if code != 200 || out["state"] != "failed" || out["failure"] != "sign_in_changed" || out["user_code"] != nil {
		t.Fatalf("changed sign-in did not reach the browser: %d %s", code, raw)
	}
}

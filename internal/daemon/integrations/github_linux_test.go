package integrations

import (
	"context"
	"net/http"
	"testing"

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

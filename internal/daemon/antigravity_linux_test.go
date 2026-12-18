//go:build linux

package daemon

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func acpPost(t *testing.T, c *ConversationController, path string, body any, want int) *httptest.ResponseRecorder {
	t.Helper()
	data, err := json.Marshal(body)
	if err != nil {
		t.Fatal(err)
	}
	r := httptest.NewRequest("POST", "http://unix"+path, strings.NewReader(string(data)))
	r.RequestURI = path
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	c.ServeHTTP(w, r)
	if w.Code != want {
		t.Fatalf("POST %s = %d, want %d: %s", path, w.Code, want, w.Body.String())
	}
	return w
}

func acpSessionAt(t *testing.T, c *ConversationController, id string) *acpSession {
	t.Helper()
	c.mu.Lock()
	defer c.mu.Unlock()
	if s := c.acpSessions[id]; s != nil {
		return s
	}
	t.Fatal("no session")
	return nil
}

func awaitACP(t *testing.T, s *acpSession, state, problem string) acpView {
	t.Helper()
	deadline := time.After(5 * time.Second)
	for {
		s.mu.Lock()
		got := s.view
		changes := s.changed
		if got.State == state && got.Problem == problem {
			got.Blocks = append([]acpBlock(nil), got.Blocks...)
			s.mu.Unlock()
			return got
		}
		s.mu.Unlock()
		select {
		case <-changes:
		case <-deadline:
			t.Fatalf("want %s/%s, got %s/%s", state, problem, got.State, got.Problem)
		}
	}
}

func TestAntigravityConversationNativeLifecycle(t *testing.T) {
	h := newHeldHarness(t)
	binary, err := filepath.Abs("../../test/fixtures/fake-acp.py")
	if err != nil {
		t.Fatal(err)
	}
	c, stop := h.daemon()
	defer stop()
	workspace := map[string]string{"workspace_id": h.workspace}
	acpPost(t, c, acpPath, workspace, 404)
	if err = savePreferences(h.root, accountPreferences{Engine: "codemirror6", Experimental: map[string]bool{acpFeature: true}}); err != nil {
		t.Fatal(err)
	}
	missing := acpPost(t, c, acpPath, workspace, 503)
	if !strings.Contains(missing.Body.String(), "acp_missing") {
		t.Fatal(missing.Body.String())
	}
	c.FixtureSetAGY(binary)
	nativeDir := filepath.Join(h.root, ".fake-acp")
	if err = os.Mkdir(nativeDir, 0700); err != nil {
		t.Fatal(err)
	}
	signedOut := filepath.Join(nativeDir, "signed-out")
	if err = os.WriteFile(signedOut, nil, 0600); err != nil {
		t.Fatal(err)
	}
	if w := acpPost(t, c, acpPath, workspace, 503); !strings.Contains(w.Body.String(), "acp_signed_out") {
		t.Fatal(w.Body.String())
	}
	if err = os.Remove(signedOut); err != nil {
		t.Fatal(err)
	}
	w := acpPost(t, c, acpPath, workspace, 200)
	var opened struct{ Session acpListing }
	if err = json.Unmarshal(w.Body.Bytes(), &opened); err != nil || opened.Session.Workspace != h.workspace {
		t.Fatal(w.Body.String(), err)
	}
	id := opened.Session.ID
	path := acpPath + "/" + id
	s := acpSessionAt(t, c, id)
	acpPost(t, c, path+"/config", map[string]string{"id": "model", "value": "model-two"}, 200)
	acpPost(t, c, path+"/config", map[string]string{"id": "model", "value": "not-offered"}, 409)
	if got := awaitACP(t, s, "idle", ""); len(got.Settings) != 2 || got.Settings[0].Current != "model-two" {
		t.Fatalf("settings: %+v", got.Settings)
	}
	prompt := func(message string) map[string]string {
		cmd, _ := uuid()
		return map[string]string{"command_id": cmd, "message": message}
	}
	acpPost(t, c, path+"/prompt", prompt("/unsupported"), 400)
	acpPost(t, c, path+"/prompt", prompt("text with /api/v1/attachments/11111111-1111-4111-8111-111111111111"), 400)
	for _, decision := range []string{"approve", "deny"} {
		send := prompt(decision)
		acpPost(t, c, path+"/prompt", send, 200)
		got := awaitACP(t, s, "waiting", "")
		if got.Permission == nil || !got.Permission.Allow || !strings.Contains(got.Permission.Detail, "example.txt") {
			t.Fatalf("permission: %+v", got.Permission)
		}
		stale, _ := uuid()
		acpPost(t, c, path+"/permission", map[string]string{"token": stale, "decision": "allow"}, 409)
		action := "allow"
		if decision == "deny" {
			action = "deny"
		}
		answer := map[string]string{"token": got.Permission.Token, "decision": action}
		acpPost(t, c, path+"/permission", answer, 200)
		got = awaitACP(t, s, "idle", "")
		if got.Permission != nil {
			t.Fatal("permission still visible")
		}
		acpPost(t, c, path+"/permission", answer, 409)
		acpPost(t, c, path+"/prompt", send, 200) // observation of same spent ID; not a new native prompt
	}
	cancel := prompt("cancel")
	acpPost(t, c, path+"/prompt", cancel, 200)
	acpPost(t, c, path+"/prompt", prompt("not queued"), 409)
	wrongTurn, _ := uuid()
	acpPost(t, c, path+"/cancel", map[string]string{"turn": wrongTurn}, 409)
	acpPost(t, c, path+"/cancel", map[string]string{"turn": cancel["command_id"]}, 200)
	got := awaitACP(t, s, "idle", "acp_cancelled")
	n := len(got.Blocks)
	if n < 9 {
		t.Fatalf("too few projected blocks: %+v", got.Blocks)
	}
	stop()
	c, stop = h.daemon()
	defer stop()
	c.FixtureSetAGY(binary)
	acpPost(t, c, path+"/open", workspace, 200)
	s = acpSessionAt(t, c, id)
	got = awaitACP(t, s, "idle", "")
	if len(got.Blocks) != n || got.Permission != nil || got.Settings[0].Current != "model-two" {
		t.Fatalf("bad native replay: %+v", got)
	}
	raw, _ := json.Marshal(got)
	for _, line := range []string{"Synthetic thinking", "Synthetic streamed reply", "Allowed once", "Denied", "example.txt"} {
		if !strings.Contains(string(raw), line) {
			t.Fatalf("replay missing %q", line)
		}
	}
	if strings.Contains(string(raw), "foreign chunk") || strings.Contains(string(raw), "not queued") {
		t.Fatal("foreign or refused content in replay")
	}
	acpPost(t, c, path+"/prompt", prompt("eof"), 200)
	awaitACP(t, s, "interrupted", "acp_interrupted")
	acpPost(t, c, path+"/open", workspace, 200)
	s = acpSessionAt(t, c, id)
	c.FixtureSetPromptTimeout(350 * time.Millisecond)
	acpPost(t, c, path+"/prompt", prompt("timeout"), 200)
	awaitACP(t, s, "interrupted", "acp_interrupted")
	<-s.released
	bindings, err := readACPBindings(h.root)
	if err != nil || len(bindings) != 1 {
		t.Fatalf("binding count: %d %v", len(bindings), err)
	}
	if err = os.Remove(filepath.Join(nativeDir, bindings[0].Native)); err != nil {
		t.Fatal(err)
	}
	if w = acpPost(t, c, path+"/open", workspace, 503); !strings.Contains(w.Body.String(), "acp_session_missing") {
		t.Fatal(w.Body.String())
	}
	// The native ID is never a route address for Pi or a participant.
	acpPost(t, c, path+"/share", struct{}{}, 404)
}

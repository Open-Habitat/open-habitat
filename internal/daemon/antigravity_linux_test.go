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
	acpPost(t, c, path+"/config", map[string]string{"id": "model", "value": "model-two", "instance": s.view.Instance}, 200)
	acpPost(t, c, path+"/config", map[string]string{"id": "model", "value": "not-offered", "instance": s.view.Instance}, 409)
	if got := awaitACP(t, s, "idle", ""); len(got.Settings) != 2 || got.Settings[0].Current != "model-two" {
		t.Fatalf("settings: %+v", got.Settings)
	}
	prompt := func(message string) map[string]string {
		cmd, _ := uuid()
		return map[string]string{"command_id": cmd, "message": message, "instance": s.view.Instance}
	}
	acpPost(t, c, path+"/prompt", prompt("/unsupported"), 400)
	acpPost(t, c, path+"/prompt", prompt("text with /api/v1/attachments/11111111-1111-4111-8111-111111111111"), 400)
	for _, decision := range []string{"approve", "deny"} {
		send := prompt(decision)
		acpPost(t, c, path+"/prompt", send, 200)
		got := awaitACP(t, s, "waiting", "")
		if got.Permission == nil || !got.Permission.Allow || !strings.Contains(got.Permission.Detail, "example.txt") || !strings.Contains(got.Permission.Detail, "Permission requested") {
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
	if got.Settings[1].Current != "high" {
		t.Fatalf("config update did not follow response: %+v", got.Settings)
	}
	jobs := c.census(t.Context(), nil)["jobs"].([]censusJob)
	if len(jobs) == 0 || jobs[0].Kind != "antigravity" {
		t.Fatalf("work census misses ACP: %+v", jobs)
	}
	stop()
	if _, err = os.Stat(filepath.Join(nativeDir, "graceful-stop")); err != nil {
		t.Fatalf("ACP did not settle on stdin EOF: %v", err)
	}
	stalePrompt := prompt("old generation")
	c, stop = h.daemon()
	defer stop()
	c.FixtureSetAGY(binary)
	acpPost(t, c, path+"/open", workspace, 200)
	s = acpSessionAt(t, c, id)
	if w := acpPost(t, c, path+"/prompt", stalePrompt, 409); !strings.Contains(w.Body.String(), "acp_stale_view") {
		t.Fatal(w.Body.String())
	}
	got = awaitACP(t, s, "idle", "")
	if len(got.Blocks) != n || got.Permission != nil || got.Settings[0].Current != "model-two" {
		t.Fatalf("bad native replay: %+v", got)
	}
	raw, _ := json.Marshal(got)
	for _, line := range []string{"Synthetic thinking", "Synthetic streamed reply", "Allowed once", "Denied", "example.txt", "once-id", "deny-id"} {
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

func TestAntigravityPermissionTargetChanges(t *testing.T) {
	s := newACPSession("native", ownershipTestID)
	s.view.Turn = ownershipTestID
	s.updateLocked(json.RawMessage(`{"sessionUpdate":"tool_call","toolCallId":"tool","title":"Read","rawInput":{"path":"first.txt"}}`), true)
	s.questions = []acpPermission{{toolID: "tool", Allow: true, allowID: "once"}}
	s.view.Permission = &s.questions[0]
	s.updateLocked(json.RawMessage(`{"sessionUpdate":"tool_call_update","toolCallId":"tool","rawInput":{"path":"second.txt"}}`), true)
	if s.view.Permission.Allow || s.view.Permission.allowID != "" {
		t.Fatal("a stale permission can approve the changed target")
	}
	s.dropLocked(1)
	if !s.toolFactsLost {
		t.Fatal("the turn may approve a tool whose details were evicted")
	}
}

func TestAntigravityAttachmentProjection(t *testing.T) {
	home := t.TempDir()
	root, err := attachmentRoot(home)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	put := func(data []byte) string {
		id, _ := uuid()
		if err := root.WriteFile(id, data, 0600); err != nil {
			t.Fatal(err)
		}
		return "/api/v1/attachments/" + id
	}
	image := put([]byte("\x89PNG\r\n\x1a\nexample"))
	text := put([]byte("example configuration\n"))
	pdf := put([]byte("%PDF-1.7\n"))
	msg := "Read the example attachments\n" + image + "\n" + text
	blocks, err := acpPromptBlocks(home, msg, true, true)
	if err != nil || len(blocks) != 3 || blocks[1]["type"] != "image" || blocks[2]["type"] != "resource" {
		t.Fatalf("attachment projection: %v, %v", blocks, err)
	}
	if _, err = acpPromptBlocks(home, msg, true, false); err == nil {
		t.Fatal("embedded context without capability")
	}
	if _, err = acpPromptBlocks(home, "unsupported "+pdf, true, true); err == nil {
		t.Fatal("PDF silently admitted")
	}
}

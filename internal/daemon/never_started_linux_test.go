//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const neverStartedKey = "bbbbbbbb-0000-4000-8000-0000000000a1"

// agentFollowUp is open-habitat agent message create --delivery follow-up
// run outside any conversation.
func (h *heldHarness) agentFollowUp(c *ConversationController, id, text string) (int, map[string]any) {
	b, _ := json.Marshal(map[string]string{"message": text, "command_id": neverStartedKey})
	w := h.post(func(w http.ResponseWriter, r *http.Request) { c.sendAgentMessage(w, r, id, "follow_up") }, string(b))
	var reply map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &reply)
	return w.Code, reply
}

func (h *heldHarness) fullStatus(c *ConversationController, id string) map[string]any {
	w := httptest.NewRecorder()
	c.observe(w, httptest.NewRequest("GET", "http://unix/status", nil), id)
	var v map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &v)
	return v
}

func refusalCode(w *httptest.ResponseRecorder) string {
	var v struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &v)
	return v.Error.Code
}

// A new conversation whose Pi cannot start receives another agent's message.
// The message is kept, visible and reported to its sender; the conversation
// cannot be closed while it would lose the message, says why, and closes
// once the message is taken back. Archive, which keeps a history, says there
// is none.
func TestNeverStartedConversationKeepsAnAgentMessageAndCloses(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	h.setFile("start-fail", "1")
	id := h.create(c)
	h.eventually("first start failed", func() bool { _, v := h.status(c, id); return v.State == "start_failed" })
	code, reply := h.agentFollowUp(c, id, "Tee yhteenveto.")
	if code != 200 || reply["state"] != "held" {
		t.Fatalf("agent follow-up: %d %v", code, reply)
	}
	h.eventually("held start failed", func() bool {
		v := h.fullStatus(c, id)
		return v["state"] == "start_failed" && v["start_problem"] != ""
	})
	v := h.fullStatus(c, id)
	others, _ := v["held_others"].([]any)
	if held, _ := v["held"].([]any); len(held) != 0 || len(others) != 1 {
		t.Fatalf("held views: %v", v)
	}
	other := others[0].(map[string]any)
	if other["command_id"] != neverStartedKey || other["source"] != "agent" || other["text"] != "Tee yhteenveto." || other["from_agent_id"] != nil {
		t.Fatalf("held agent message: %v", other)
	}
	if v["start_problem"] != "pi_start_failed" || v["native_history"] != "missing" {
		t.Fatalf("start problem: %v", v)
	}
	// The sender learns that the message waits for a start that failed.
	if code, reply := h.agentFollowUp(c, id, "Tee yhteenveto."); code != 200 || reply["outcome"] != "held" || reply["start_problem"] != "pi_start_failed" {
		t.Fatalf("sender's repeat: %d %v", code, reply)
	}
	closeIt := func() *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		c.closeEmpty(w, httptest.NewRequest("POST", "http://unix/close", nil), id)
		return w
	}
	if w := closeIt(); w.Code != 409 || refusalCode(w) != "undelivered_messages" {
		t.Fatalf("close with a held message: %d %s", w.Code, w.Body.String())
	}
	w := httptest.NewRecorder()
	c.agentArchiveObservation(w, id)
	if w.Code != 409 || refusalCode(w) != "no_native_history" {
		t.Fatalf("archive show: %d %s", w.Code, w.Body.String())
	}
	// A stop, as the person tried, changes none of that.
	h.post(func(w http.ResponseWriter, r *http.Request) {
		c.stop(w, httptest.NewRequest("POST", "http://unix/stop", nil), id)
	}, "")
	h.eventually("stopped", func() bool { _, v := h.status(c, id); return v.State == "stopped" })
	if w := closeIt(); w.Code != 409 || refusalCode(w) != "undelivered_messages" {
		t.Fatalf("close after stop: %d %s", w.Code, w.Body.String())
	}
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.cancelHeld(w, r, id) }, `{"command_id":"`+heldA+`"}`); w.Code != 200 {
		t.Fatalf("take back: %d %s", w.Code, w.Body.String())
	}
	if w := closeIt(); w.Code != 200 {
		t.Fatalf("close after taking back: %d %s", w.Code, w.Body.String())
	}
	c.mu.Lock()
	gone := c.sessions[id] == nil
	c.mu.Unlock()
	if !gone {
		t.Fatal("closed conversation is still held by the daemon")
	}
	if prompts := h.prompts(); len(prompts) != 0 {
		t.Fatalf("a taken-back message reached Pi: %q", prompts)
	}
}

// The same message is delivered, once, when a later start succeeds: a
// retry of the failed start, or of one that was stopped meanwhile (which
// has no history to continue).
func TestHeldAgentMessageIsDeliveredByALaterStart(t *testing.T) {
	for _, stopped := range []bool{false, true} {
		t.Run(map[bool]string{false: "start_failed", true: "stopped"}[stopped], func(t *testing.T) { heldAgentMessageDelivered(t, stopped) })
	}
}

func heldAgentMessageDelivered(t *testing.T, stopFirst bool) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	h.setFile("start-fail", "1")
	id := h.create(c)
	h.eventually("first start failed", func() bool { _, v := h.status(c, id); return v.State == "start_failed" })
	if code, reply := h.agentFollowUp(c, id, "Tee yhteenveto."); code != 200 || reply["state"] != "held" {
		t.Fatalf("agent follow-up: %d %v", code, reply)
	}
	h.eventually("held start failed", func() bool { return h.fullStatus(c, id)["start_problem"] == "pi_start_failed" })
	if stopFirst {
		h.post(func(w http.ResponseWriter, r *http.Request) {
			c.stop(w, httptest.NewRequest("POST", "http://unix/stop", nil), id)
		}, "")
		h.eventually("stopped", func() bool { _, v := h.status(c, id); return v.State == "stopped" })
	}
	h.setFile("start-fail", "")
	if w := h.post(func(w http.ResponseWriter, r *http.Request) {
		c.continueEnded(w, httptest.NewRequest("POST", "http://unix/continue", nil), id)
	}, ""); w.Code != 200 {
		t.Fatalf("resume: %d %s", w.Code, w.Body.String())
	}
	h.eventually("delivered", func() bool { return h.receipt(c, id, neverStartedKey) == "accepted" })
	prompts := h.prompts()
	if len(prompts) != 1 || !strings.Contains(prompts[0], "Tee yhteenveto.") || !strings.Contains(prompts[0], neverStartedKey) {
		t.Fatalf("native prompts: %q", prompts)
	}
	if code, reply := h.agentFollowUp(c, id, "Tee yhteenveto."); code != 200 || reply["outcome"] != "accepted" || reply["start_problem"] != nil {
		t.Fatalf("sender's repeat after delivery: %d %v", code, reply)
	}
}

// A start that cannot happen because the conversation's workspace is gone
// says so, instead of "unproven".
func TestHeldStartNamesAMissingWorkspace(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	h.setFile("start-fail", "1")
	id := h.create(c)
	h.eventually("first start failed", func() bool { _, v := h.status(c, id); return v.State == "start_failed" })
	h.setFile("start-fail", "")
	if err := os.Rename(filepath.Join(h.root, "src", "project"), filepath.Join(h.root, "moved")); err != nil {
		t.Fatal(err)
	}
	if w := h.send(c, id, "Hei", heldB); w.Code != 200 {
		t.Fatalf("held send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("start failed", func() bool { _, v := h.status(c, id); return v.State == "start_failed" && v.StartProblem != "" })
	if _, v := h.status(c, id); v.StartProblem != "workspace_unavailable" {
		t.Fatalf("start problem: %q", v.StartProblem)
	}
}

//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/transport"
)

const (
	stoppedA = "cccccccc-0000-4000-8000-00000000000a"
	stoppedB = "cccccccc-0000-4000-8000-00000000000b"
	stoppedC = "cccccccc-0000-4000-8000-00000000000c"
	stoppedD = "cccccccc-0000-4000-8000-00000000000d"
	stoppedE = "cccccccc-0000-4000-8000-00000000000e"
)

// agentSend is `agent message create` from outside the person's
// conversations, through the agent route.
func (h *heldHarness) agentSend(c *ConversationController, id, kind, text, key string) (int, string) {
	b, _ := json.Marshal(map[string]string{"message": text, "command_id": key})
	w := h.post(func(w http.ResponseWriter, r *http.Request) { c.sendAgentMessage(w, r, id, kind) }, string(b))
	return w.Code, w.Body.String()
}

// agentTexts returns the agent messages Pi received, without their blocks.
func (h *heldHarness) agentTexts() []string {
	var out []string
	for _, p := range h.prompts() {
		if _, rest, ok := strings.Cut(p, "</agent-message>\n\n"); ok {
			out = append(out, rest)
		}
	}
	return out
}

// settledConversation creates a conversation and runs one turn in it.
func (h *heldHarness) settledConversation(c *ConversationController) string {
	h.t.Helper()
	id := h.create(c)
	if w := h.send(c, id, "Alku", heldA); w.Code != 200 {
		h.t.Fatalf("first send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("first turn settled", func() bool {
		_, v := h.status(c, id)
		return v.State == "idle" && h.receipt(c, id, heldA) == "accepted"
	})
	return id
}

// A follow-up or a send to a conversation whose Pi is stopped starts Pi and
// is delivered once: with the handle of the person's stop, and with no
// handle at all after a daemon restart. The same key then answers with the
// outcome and reaches Pi no second time.
func TestAgentMessageToAStoppedConversationStartsItsPi(t *testing.T) {
	h := newHeldHarness(t)
	first, stopFirst := h.daemon()
	id := h.settledConversation(first)
	w := httptest.NewRecorder()
	first.stop(w, httptest.NewRequest("POST", "http://unix/x", nil), id)
	h.eventually("stopped by the person", func() bool { _, v := h.status(first, id); return v.State == "stopped" })

	code, out := h.agentSend(first, id, "follow_up", "Jatko", stoppedA)
	if code != 200 || !strings.Contains(out, `"state":"held"`) || !strings.Contains(out, `"delivery":"follow-up"`) || strings.Contains(out, "start_problem") {
		t.Fatalf("follow-up to a stopped conversation: %d %s", code, out)
	}
	h.eventually("follow-up delivered", func() bool { return h.receipt(first, id, stoppedA) == "accepted" })
	h.eventually("its turn settled", func() bool { _, v := h.status(first, id); return v.State == "idle" })
	if code, out := h.agentSend(first, id, "follow_up", "Jatko", stoppedA); code != 200 || !strings.Contains(out, `"outcome":"accepted"`) {
		t.Fatalf("same key after delivery: %d %s", code, out)
	}
	if got := h.agentTexts(); len(got) != 1 || got[0] != "Jatko" {
		t.Fatalf("Pi received %q", got)
	}

	stopFirst()
	h.eventually("first incarnation's Pi reaped", func() bool {
		first.mu.Lock()
		defer first.mu.Unlock()
		return first.sessions[id].dead
	})
	second, stopSecond := h.daemon()
	defer stopSecond()
	if _, v := h.status(second, id); v.State != "stopped" {
		t.Fatalf("after restart: %+v", v)
	}
	for _, m := range []struct{ kind, text, key string }{{"send", "Uusi", stoppedB}, {"follow_up", "Vielä", stoppedC}} {
		code, out := h.agentSend(second, id, m.kind, m.text, m.key)
		if code != 200 || !strings.Contains(out, `"state":"held"`) || strings.Contains(out, "start_problem") {
			t.Fatalf("%s to a stopped conversation without a handle: %d %s", m.kind, code, out)
		}
		h.eventually(m.kind+" delivered", func() bool { return h.receipt(second, id, m.key) == "accepted" })
		h.eventually(m.kind+" turn settled", func() bool { _, v := h.status(second, id); return v.State == "idle" })
		if code, out := h.agentSend(second, id, m.kind, m.text, m.key); code != 200 || !strings.Contains(out, `"outcome":"accepted"`) {
			t.Fatalf("same key after %s: %d %s", m.kind, code, out)
		}
		// Stop it again for the next delivery kind.
		w := httptest.NewRecorder()
		second.stop(w, httptest.NewRequest("POST", "http://unix/x", nil), id)
		h.eventually("stopped again", func() bool { _, v := h.status(second, id); return v.State == "stopped" })
	}
	if got := h.agentTexts(); len(got) != 3 || got[1] != "Uusi" || got[2] != "Vielä" {
		t.Fatalf("Pi received %q", got)
	}
}

// An idle conversation takes a follow-up as a new turn; a working one queues
// a follow-up and definitely refuses a send, whose key stays unspent and is
// delivered by the same command once the turn has ended.
func TestAgentMessageToAnIdleAndABusyConversation(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.settledConversation(c)

	h.setFile("prompt-hold", "1")
	if code, out := h.agentSend(c, id, "follow_up", "Lepäävälle", stoppedA); code != 200 || !strings.Contains(out, `"state":"pending"`) {
		t.Fatalf("follow-up to an idle conversation: %d %s", code, out)
	}
	h.eventually("the idle follow-up runs as a turn", func() bool { _, v := h.status(c, id); return v.State == "accepted" })
	if code, out := h.agentSend(c, id, "follow_up", "Jonoon", stoppedB); code != 200 || !strings.Contains(out, `"state":"pending"`) {
		t.Fatalf("follow-up to a busy conversation: %d %s", code, out)
	}
	// The synthetic Pi answers nothing while its turn is held: the key says
	// the message is still on its way, and it is not written again.
	if code, out := h.agentSend(c, id, "follow_up", "Jonoon", stoppedB); code != 200 || !strings.Contains(out, `"outcome":"pending"`) {
		t.Fatalf("same key while the follow-up is on its way: %d %s", code, out)
	}
	code, out := h.agentSend(c, id, "send", "Kesken", stoppedC)
	if code != 409 || !strings.Contains(out, `"message_not_admitted"`) {
		t.Fatalf("send to a busy conversation: %d %s", code, out)
	}
	c.mu.Lock()
	spent := c.sessions[id].commands[stoppedC]
	c.mu.Unlock()
	if spent {
		t.Fatal("a refused send spent its key")
	}
	h.setFile("prompt-hold", "")
	h.eventually("Pi took the queued follow-up", func() bool {
		code, out := h.agentSend(c, id, "follow_up", "Jonoon", stoppedB)
		return code == 200 && strings.Contains(out, `"outcome":"accepted"`)
	})
	h.eventually("turn ended", func() bool { _, v := h.status(c, id); return v.State == "idle" })
	h.eventually("the follow-up kept by Pi's queue runs as its own turn", func() bool {
		got := h.agentTexts()
		_, v := h.status(c, id)
		return len(got) == 2 && got[1] == "Jonoon" && v.State == "idle"
	})
	if code, out := h.agentSend(c, id, "send", "Kesken", stoppedC); code != 200 || !strings.Contains(out, `"state":"pending"`) {
		t.Fatalf("the refused key again after the turn: %d %s", code, out)
	}
	h.eventually("the retried send delivered", func() bool { return h.receipt(c, id, stoppedC) == "accepted" })
	if got := h.agentTexts(); len(got) != 3 || got[0] != "Lepäävälle" || got[1] != "Jonoon" || got[2] != "Kesken" {
		t.Fatalf("Pi's prompts %q", got)
	}
}

// A start that fails is in the first reply: the message is held, not on its
// way. The same key answers the same; another message is refused by name,
// tries the start once more, and gets through with its own key once Pi
// starts.
func TestAgentMessageWhenTheStoppedConversationCannotStart(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.settledConversation(c)
	w := httptest.NewRecorder()
	c.stop(w, httptest.NewRequest("POST", "http://unix/x", nil), id)
	h.eventually("stopped", func() bool { _, v := h.status(c, id); return v.State == "stopped" })

	h.setFile("start-fail", "1")
	code, out := h.agentSend(c, id, "follow_up", "Eka", stoppedA)
	if code != 200 || !strings.Contains(out, `"state":"held"`) || !strings.Contains(out, `"outcome":"held"`) || !strings.Contains(out, `"start_problem":"pi_start_failed"`) {
		t.Fatalf("follow-up whose start fails: %d %s", code, out)
	}
	if code, again := h.agentSend(c, id, "follow_up", "Eka", stoppedA); code != 200 || !strings.Contains(again, `"outcome":"held"`) || !strings.Contains(again, `"start_problem":"pi_start_failed"`) {
		t.Fatalf("same key after the failed start: %d %s", code, again)
	}
	launches := len(h.lines("launches.log"))
	// Another message: refused by name after one more start, which fails too.
	for _, kind := range []string{"follow_up", "send"} {
		code, out := h.agentSend(c, id, kind, "Toka", stoppedB)
		if code != 409 || !strings.Contains(out, `"undelivered_messages"`) {
			t.Fatalf("%s behind a held message: %d %s", kind, code, out)
		}
		h.eventually("the retried start failed", func() bool { _, v := h.status(c, id); return v.State == "start_failed" })
		launches++
		if got := len(h.lines("launches.log")); got != launches {
			t.Fatalf("%s tried the start %d times", kind, got-launches+1)
		}
	}
	c.mu.Lock()
	spent, held := c.sessions[id].commands[stoppedB], len(c.sessions[id].held)
	c.mu.Unlock()
	if spent || held != 1 {
		t.Fatalf("refused message: spent %v, held %d", spent, held)
	}
	// Pi can start again: the same refused key now starts it, the held
	// message is delivered first, and the follow-up after it.
	h.setFile("start-fail", "")
	if code, out := h.agentSend(c, id, "follow_up", "Toka", stoppedB); code != 200 {
		t.Fatalf("the refused key once Pi starts: %d %s", code, out)
	}
	h.eventually("both delivered", func() bool {
		code, out := h.agentSend(c, id, "follow_up", "Toka", stoppedB)
		return h.receipt(c, id, stoppedA) == "accepted" && code == 200 && strings.Contains(out, `"outcome":"accepted"`)
	})
	h.eventually("turns settled", func() bool {
		_, v := h.status(c, id)
		got := h.agentTexts()
		return v.State == "idle" && len(got) >= 1 && got[0] == "Eka"
	})
}

// An archived receiver and one Habitat may not start are refused by name,
// for a follow-up as for a send, and nothing starts.
func TestAgentMessageRefusalsNameWhatTheSenderCanActOn(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.settledConversation(c)
	w := httptest.NewRecorder()
	c.stop(w, httptest.NewRequest("POST", "http://unix/x", nil), id)
	h.eventually("stopped", func() bool { _, v := h.status(c, id); return v.State == "stopped" })
	visibility, err := loadVisibility(h.root)
	if err != nil {
		t.Fatal(err)
	}
	visibility.Conversations["pi:"+id] = json.RawMessage(`{"archived_at":"2026-10-06T12:00:00Z"}`)
	if err := saveVisibility(h.root, visibility); err != nil {
		t.Fatal(err)
	}
	launches := len(h.lines("launches.log"))
	for _, kind := range []string{"follow_up", "send"} {
		if code, out := h.agentSend(c, id, kind, "Arkistoon", stoppedD); code != 409 || !strings.Contains(out, `"conversation_archived"`) {
			t.Fatalf("%s to an archived conversation: %d %s", kind, code, out)
		}
	}
	const terminal = ownershipTestID
	dir := filepath.Join(h.root, ".pi", "agent", "sessions", "terminal")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	header := fmt.Sprintf("{\"type\":\"session\",\"version\":3,\"id\":%q,\"cwd\":%q}\n", terminal, filepath.Join(h.root, "src", "project"))
	if err := os.WriteFile(filepath.Join(dir, "x_"+terminal+".jsonl"), []byte(header), 0600); err != nil {
		t.Fatal(err)
	}
	for _, kind := range []string{"follow_up", "send"} {
		if code, out := h.agentSend(c, terminal, kind, "Päätteeseen", stoppedE); code != 409 || !strings.Contains(out, `"read_only_history"`) {
			t.Fatalf("%s to terminal history: %d %s", kind, code, out)
		}
	}
	if got := len(h.lines("launches.log")); got != launches {
		t.Fatalf("a refused message launched Pi: %d -> %d", launches, got)
	}
}

// A message to an archived conversation that was handed over names the last
// open conversation in the chain, in the refusal and in conversation show.
// An archived or missing successor keeps today's answer, and nothing is sent
// to the successor by itself.
func TestAgentMessageToArchivedHandoffNamesOpenSuccessor(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	from := h.settledConversation(c)
	cwd := filepath.Join(h.root, "src", "project")
	const (
		second = "bbbbbbbb-1111-4111-8111-111111111111"
		third  = "bbbbbbbb-2222-4222-8222-222222222222"
		linkA  = "dddddddd-1111-4111-8111-111111111111"
		linkB  = "dddddddd-2222-4222-8222-222222222222"
	)
	writeSession(t, h.root, second, cwd, `{"type":"session_info","name":"Seuraava vaihe"}`)
	state, err := loadVisibility(h.root)
	if err != nil {
		t.Fatal(err)
	}
	if putHandoff(state, handoffLink{From: from, To: second, Key: linkA, Archived: true}) != nil ||
		putHandoffField(state, from, "archived_at", json.RawMessage(`"2026-10-06T12:00:00Z"`)) != nil ||
		saveVisibility(h.root, state) != nil {
		t.Fatal("persist archived handoff")
	}
	launches, sent := len(h.lines("launches.log")), len(h.agentTexts())
	checkRefusal := func(key, wantAgent, wantTitle string) string {
		t.Helper()
		code, out := h.agentSend(c, from, "follow_up", "Viesti", key)
		if code != 409 || !strings.Contains(out, `"conversation_archived"`) {
			t.Fatalf("refusal: %d %s", code, out)
		}
		if wantAgent == "" {
			if strings.Contains(out, `"successor"`) || strings.Contains(out, "the work went on") {
				t.Fatalf("refusal names a successor: %s", out)
			}
			return out
		}
		if !strings.Contains(out, `"successor"`) || !strings.Contains(out, `"agent_id":"pi:`+wantAgent+`"`) || !strings.Contains(out, `"title":"`+wantTitle+`"`) {
			t.Fatalf("refusal missing successor %s (%s): %s", wantAgent, wantTitle, out)
		}
		validateAgainstSchema(t, "error.schema.json", "", []byte(out))
		return out
	}
	checkRefusal(stoppedA, second, "Seuraava vaihe")
	if got := len(h.lines("launches.log")); got != launches {
		t.Fatalf("a refused message launched Pi: %d -> %d", launches, got)
	}
	if got := len(h.agentTexts()); got != sent {
		t.Fatalf("a refused message was sent: %d -> %d", sent, got)
	}
	// conversation show reports the same successor.
	show := httptest.NewRecorder()
	c.observe(show, httptest.NewRequest("GET", "http://unix/status", nil), from)
	var status struct {
		Successor *struct {
			AgentID string `json:"agent_id"`
			Title   string `json:"title"`
		} `json:"successor"`
	}
	if show.Code != 200 || json.Unmarshal(show.Body.Bytes(), &status) != nil || status.Successor == nil ||
		status.Successor.AgentID != "pi:"+second || status.Successor.Title != "Seuraava vaihe" {
		t.Fatalf("conversation show: %d %s", show.Code, show.Body)
	}
	handoffRead := httptest.NewRecorder()
	c.readHandoff(handoffRead, from)
	if handoffRead.Code != 200 || json.Unmarshal(handoffRead.Body.Bytes(), &status) != nil || status.Successor == nil ||
		status.Successor.AgentID != "pi:"+second || status.Successor.Title != "Seuraava vaihe" {
		t.Fatalf("handoff read: %d %s", handoffRead.Code, handoffRead.Body)
	}

	// A chain of handoffs names the last conversation that is open.
	writeSession(t, h.root, third, cwd, `{"type":"session_info","name":"Kolmas vaihe"}`)
	state, err = loadVisibility(h.root)
	if err != nil {
		t.Fatal(err)
	}
	if putHandoff(state, handoffLink{From: second, To: third, Key: linkB, Archived: true}) != nil ||
		putHandoffField(state, second, "archived_at", json.RawMessage(`"2026-10-06T12:01:00Z"`)) != nil ||
		saveVisibility(h.root, state) != nil {
		t.Fatal("persist handoff chain")
	}
	checkRefusal(stoppedB, third, "Kolmas vaihe")

	// When no handover successor is open, today's answer stands.
	state, err = loadVisibility(h.root)
	if err != nil {
		t.Fatal(err)
	}
	if putHandoffField(state, third, "archived_at", json.RawMessage(`"2026-10-06T12:02:00Z"`)) != nil ||
		saveVisibility(h.root, state) != nil {
		t.Fatal("archive last successor")
	}
	checkRefusal(stoppedC, "", "")
	show = httptest.NewRecorder()
	c.observe(show, httptest.NewRequest("GET", "http://unix/status", nil), from)
	if strings.Contains(show.Body.String(), `"successor"`) {
		t.Fatalf("conversation show names an archived successor: %s", show.Body)
	}
}

// An agent's message is never joined with the held ones, so it is not
// measured together with them: behind a long held message it is refused by
// name, not as too long.
func TestAgentMessageBehindALongHeldMessageIsNotTooLong(t *testing.T) {
	home := t.TempDir()
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{}}
	c.sessions[aamTarget] = &conversation{id: aamTarget, cwd: home, workspace: aamWorkspace, rpc: stoppedRPC(), state: "starting", commands: map[string]bool{}, held: []heldMessage{{id: "x", text: strings.Repeat("a", 40000)}}}
	body, _ := json.Marshal(map[string]string{"message": strings.Repeat("b", 30000), "command_id": stoppedA})
	for _, agent := range []bool{true, false} {
		req := httptest.NewRequest("POST", "http://unix/x", strings.NewReader(string(body)))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		if agent {
			c.sendAgentMessage(w, req, aamTarget, "send")
			if w.Code != 409 || !strings.Contains(w.Body.String(), `"undelivered_messages"`) {
				t.Fatalf("agent message behind a long held one: %d %s", w.Code, w.Body.String())
			}
			continue
		}
		// The person's own message would join it, and together they are too long.
		c.admitMessage(w, req, aamTarget, "send", true, nil)
		if w.Code != 400 || !strings.Contains(w.Body.String(), `"message_too_long"`) {
			t.Fatalf("the person's message behind a long held one: %d %s", w.Code, w.Body.String())
		}
	}
}

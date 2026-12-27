//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/guestmessage"
	"github.com/open-habitat/open-habitat/internal/replyblock"
	"github.com/open-habitat/open-habitat/internal/testpython"
)

// restart is a planned stop and the next daemon.
func (h *heldHarness) restart(stop func()) (*ConversationController, func()) {
	stop()
	c, next := h.daemon()
	return c, next
}

// The first message of a new conversation is held while Pi starts, and no
// history remembers the conversation yet. A restart then keeps both.
func TestAMessageHeldForAFirstStartSurvivesARestart(t *testing.T) {
	for _, crash := range []bool{false, true} {
		h := newHeldHarness(t)
		h.setFile("start-delay", "2")
		first, stop := h.daemon()
		id := h.create(first)
		for _, m := range [][2]string{{"Ensimmäinen", heldA}, {"Toinen", heldB}} {
			if w := h.send(first, id, m[0], m[1]); w.Code != 200 {
				t.Fatalf("send: %d %s", w.Code, w.Body.String())
			}
		}
		if crash {
			h.daemonCrash(first)
		} else {
			stop()
		}
		h.setFile("start-delay", "")
		c, stopSecond := h.daemon()
		code, view := h.status(c, id)
		if code != 200 || view.WorkspaceID != h.workspace {
			t.Fatalf("crash=%v: the conversation is gone: %d %+v", crash, code, view)
		}
		if info, err := os.Stat(filepath.Join(h.root, "pi-owners", id+unsentSuffix)); err != nil || info.Mode().Perm() != 0600 {
			t.Fatalf("record on disk: %v %v", info, err)
		}
		c.wakeWaitingRests(context.Background(), time.Now())
		if crash {
			if left := h.undelivered(c, id); len(left) != 2 || left[0].Text != "Ensimmäinen" || !left[1].Certain || len(h.prompts()) != 0 {
				t.Fatalf("after a crash: %+v, prompts %q", left, h.prompts())
			}
			if w := h.resolve(c, id, heldA, "discard"); w.Code != 200 {
				t.Fatalf("discard: %d %s", w.Code, w.Body.String())
			}
			if w := h.resolve(c, id, heldB, "send"); w.Code != 200 {
				t.Fatalf("send: %d %s", w.Code, w.Body.String())
			}
		}
		h.eventually("delivered", func() bool { return h.receipt(c, id, heldB) == "accepted" })
		want := map[bool]string{false: "Ensimmäinen\n\nToinen", true: "Toinen"}[crash]
		if got := h.prompts(); len(got) != 1 || got[0] != want {
			t.Fatalf("crash=%v: prompts %q", crash, got)
		}
		stopSecond()
	}
}

// A message from another conversation is never joined with the person's, and
// its sender's key still answers after the restart.
func TestAnAgentsMessageSurvivesARestartOnItsOwn(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("start-fail", "1")
	first, stop := h.daemon()
	id := h.create(first)
	h.eventually("start failed", func() bool { _, v := h.status(first, id); return v.State == "start_failed" })
	if code, reply := h.agentFollowUp(first, id, "Tee yhteenveto."); code != 200 {
		t.Fatalf("agent message: %d %v", code, reply)
	}
	h.setFile("start-fail", "")
	c, stopSecond := h.restart(stop)
	defer stopSecond()
	if code, reply := h.agentFollowUp(c, id, "Tee yhteenveto."); code != 200 || reply["outcome"] != "held" {
		t.Fatalf("the sender's repeat after a restart: %d %v", code, reply)
	}
	if code, _ := h.agentFollowUp(c, id, "Jotain muuta."); code != 409 {
		t.Fatalf("another text under the same key: %d", code)
	}
	c.wakeWaitingRests(context.Background(), time.Now())
	h.eventually("delivered", func() bool { return h.receipt(c, id, neverStartedKey) == "accepted" })
	if got := h.prompts(); len(got) != 1 || !strings.HasPrefix(got[0], "<agent-message ") || strings.Count(got[0], "Tee yhteenveto.") != 1 {
		t.Fatalf("prompts %q", got)
	}
}

// Messages that waited are separate prompts in their order, and one sent
// before the check runs follows them.
func TestRestoredMessagesKeepTheirOrderAndANewOneFollows(t *testing.T) {
	h := newHeldHarness(t)
	first, stop := h.daemon()
	id := h.create(first)
	h.send(first, id, "Alku", heldA)
	h.eventually("settled", func() bool { _, v := h.status(first, id); return v.State == "idle" && len(h.prompts()) == 1 })
	stop()
	path, _ := first.rewindSessionPath(id)
	rec := unsentRecord{SchemaVersion: 1, Stopped: stamp(time.Now()), Messages: []unsentMessage{
		{ID: heldB, Kind: "follow_up", Text: "Jono yksi", At: stamp(time.Now()), Seq: 1},
		{ID: heldC, Kind: "follow_up", Text: "Jono kaksi", At: stamp(time.Now()), Seq: 2},
	}}
	b, _ := json.Marshal(rec)
	if err := os.WriteFile(filepath.Join(h.root, "pi-owners", id+unsentSuffix), b, 0600); err != nil || path == "" {
		t.Fatal(err, path)
	}
	c, stopSecond := h.daemon()
	defer stopSecond()
	if w := h.send(c, id, "Uusi", heldD); w.Code != 200 {
		t.Fatalf("send behind restored: %d %s", w.Code, w.Body.String())
	}
	// A repeat of a command from before the restart is that message.
	if w := h.send(c, id, "Jono yksi", heldB); w.Code != 200 {
		t.Fatalf("repeat: %d %s", w.Code, w.Body.String())
	}
	h.deliveredInOrder(c, id)
}

// A turn that ends just as the next waiting message is written to its queue
// leaves that message with a settled Pi. It is taken out again and goes
// before the newer one, and the record does not outlive it: also a follow-up
// the person wrote behind restored ones, which admission holds as here.
func TestAWaitingFollowUpThatMissesItsTurnKeepsItsPlace(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("prompt-hold", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.send(c, id, "Jono yksi", heldB)
	h.eventually("the turn runs", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		return c.sessions[id].runActive && c.sessions[id].state == "accepted"
	})
	c.mu.Lock()
	s := c.sessions[id]
	for _, m := range []unsentMessage{{ID: heldC, Kind: "follow_up", Text: "Jono kaksi"}, {ID: heldD, Kind: "send", Text: "Uusi"}} {
		if err := c.keepUnsentLocked(s, m, nil); err != nil {
			t.Error(err)
		}
		s.commands[m.ID] = true
		item := heldMessage{id: m.ID, text: m.Text, seq: s.nextHeldSeq()}
		if m.Kind != "send" {
			item.kind, item.alone = m.Kind, true
		}
		s.held = append(s.held, item)
	}
	c.mu.Unlock()
	fed := make(chan struct{})
	go func() { c.feedQueue(s); close(fed) }()
	h.eventually("the follow-up is written", func() bool { return h.receipt(c, id, heldC) == "pending" })
	h.setFile("prompt-hold", "") // the synthetic Pi reads it only once settled
	<-fed
	h.deliveredInOrder(c, id)
}

// deliveredInOrder waits for the three messages of an order test: each is a
// prompt of its own, once, and the record goes with the last.
func (h *heldHarness) deliveredInOrder(c *ConversationController, id string) {
	h.t.Helper()
	h.eventually("all delivered", func() bool { return h.receipt(c, id, heldD) == "accepted" })
	h.eventually("record gone", func() bool {
		_, err := os.Stat(filepath.Join(h.root, "pi-owners", id+unsentSuffix))
		return os.IsNotExist(err)
	})
	var got []string
	for _, p := range h.prompts() {
		if strings.HasPrefix(p, "Jono") || p == "Uusi" {
			got = append(got, p)
		}
	}
	if strings.Join(got, "|") != "Jono yksi|Jono kaksi|Uusi" {
		h.t.Fatalf("prompts %q", h.prompts())
	}
	// None also went through Pi's queue.
	all := strings.Join(h.userTexts(id), "|")
	if !strings.HasSuffix(all, "Jono yksi|Jono kaksi|Uusi") || strings.Count(all, "Jono") != 2 || strings.Count(all, "Uusi") != 1 {
		h.t.Fatalf("history %q", all)
	}
}

// History decides, whatever a record says: a delivered text is not offered
// again, an equal earlier one does not pass for it, and a message that could
// be this one in other words makes the outcome unknown.
func TestHistoryDecidesWhatWasDelivered(t *testing.T) {
	at := time.Date(2030, 1, 1, 12, 0, 0, 0, time.UTC)
	line := func(minute int, text string) string {
		b, _ := json.Marshal(map[string]any{"type": "message", "id": "e" + text[:1], "timestamp": stamp(at.Add(time.Duration(minute) * time.Minute)), "message": map[string]any{"role": "user", "content": []any{map[string]any{"type": "text", "text": text}}}})
		return string(b) + "\n"
	}
	write := func(text string, minute int, offset int64) unsentMessage {
		w := newUnsentWrite(text, false, offset)
		w.At = stamp(at.Add(time.Duration(minute) * time.Minute))
		return unsentMessage{ID: heldA, Kind: "follow_up", Text: text, Sent: w}
	}
	early := line(1, "jatka")
	for _, tc := range []struct {
		name, history string
		m             unsentMessage
		found         bool
		absent        string
	}{
		{"delivered", early + line(3, "jatka"), write("jatka", 2, int64(len(early))), true, ""},
		{"only an equal earlier one", early, write("jatka", 2, int64(len(early))), false, unsentUndelivered},
		{"an earlier one, history size unknown", early, write("jatka", 2, -1), false, unsentUndelivered},
		{"another message since", early + line(3, "Jatka vain"), write("jatka", 2, int64(len(early))), false, unsentUnknown},
		// The clock was set back: the place in the file still tells.
		{"delivered by a clock behind", early + line(0, "jatka"), write("jatka", 2, int64(len(early))), true, ""},
	} {
		path := filepath.Join(t.TempDir(), "s.jsonl")
		if err := os.WriteFile(path, []byte(tc.history), 0600); err != nil {
			t.Fatal(err)
		}
		seen, ok := readUnsentDeliveries(path, os.Geteuid(), unsentRecord{Messages: []unsentMessage{tc.m}})
		if !ok || seen.found[tc.m.Sent.Batch] != tc.found {
			t.Fatalf("%s: found %v (%v)", tc.name, seen.found, ok)
		}
		if !tc.found && seen.absent(tc.m) != tc.absent {
			t.Fatalf("%s: %s, want %s", tc.name, seen.absent(tc.m), tc.absent)
		}
	}
	// Two equal messages, one of them in history: one is left.
	two := []unsentMessage{write("jatka", 2, 0), write("jatka", 3, 0)}
	path := filepath.Join(t.TempDir(), "s.jsonl")
	_ = os.WriteFile(path, []byte(line(4, "jatka")), 0600)
	seen, _ := readUnsentDeliveries(path, os.Geteuid(), unsentRecord{Messages: two})
	if !seen.found[two[0].Sent.Batch] || seen.found[two[1].Sent.Batch] {
		t.Fatalf("equal texts: %v", seen.found)
	}
	// A slash command an extension may have run leaves no trace.
	slash := write("/muistiinpano osta maitoa", 5, 0)
	slash.Kind = "send"
	if got := seen.absent(slash); got != unsentUnknown {
		t.Fatalf("an extension's command: %s", got)
	}
}

// A typed shell command is never run by a restart; its words are kept.
func TestAHeldShellCommandIsKeptButNotRunAfterARestart(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("start-delay", "2")
	first, stop := h.daemon()
	id := h.create(first)
	b, _ := json.Marshal(map[string]any{"command": "make puhdas", "command_id": heldA, "exclude_from_context": true})
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { first.startCommand(w, r, id) }, string(b)); w.Code != 200 {
		t.Fatalf("command: %d %s", w.Code, w.Body.String())
	}
	c, stopSecond := h.restart(stop)
	defer stopSecond()
	c.wakeWaitingRests(context.Background(), time.Now())
	left := h.undelivered(c, id)
	if len(left) != 1 || left[0].Kind != "command" || left[0].Text != "!!make puhdas" {
		t.Fatalf("undelivered: %+v", left)
	}
	if w := h.resolve(c, id, heldA, "send"); w.Code != 409 {
		t.Fatalf("a press ran a shell command: %d %s", w.Code, w.Body.String())
	}
	if w := h.resolve(c, id, heldA, "discard"); w.Code != 200 || len(h.undelivered(c, id)) != 0 {
		t.Fatalf("take back: %d %s", w.Code, w.Body.String())
	}
	if ran := h.lines("bash.log"); len(ran) != 0 {
		t.Fatalf("the command ran: %q", ran)
	}
}

// What the person took back stays as not delivered across a restart: no
// second turn sends it, and only the person's press does (or removal drops it).
func TestTakenBackMessagesStayUndeliveredAndDoNotReturnToPi(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("start-delay", "2")
	first, stop := h.daemon()
	id := h.create(first)
	h.send(first, id, "Peruttava", heldA)
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { first.cancelHeld(w, r, id) }, `{"command_id":"`+heldB+`"}`); w.Code != 200 {
		t.Fatalf("cancel: %d %s", w.Code, w.Body.String())
	}
	if _, err := os.Stat(filepath.Join(h.root, "pi-owners", id+unsentSuffix)); err != nil {
		t.Fatalf("a taken-back message was not kept: %v", err)
	}
	c, stopSecond := h.restart(stop)
	defer stopSecond()
	left := h.undelivered(c, id)
	if len(left) != 1 || left[0].Text != "Peruttava" || !left[0].Certain {
		t.Fatalf("undelivered: %+v", left)
	}
	if len(h.prompts()) != 0 {
		t.Fatalf("a taken-back message reached Pi after the restart: %q", h.prompts())
	}
	if w := h.resolve(c, id, heldA, "discard"); w.Code != 200 || len(h.undelivered(c, id)) != 0 {
		t.Fatalf("take back: %d %s", w.Code, w.Body.String())
	}
	if _, err := os.Stat(filepath.Join(h.root, "pi-owners", id+unsentSuffix)); !os.IsNotExist(err) {
		t.Fatalf("a discarded message stayed on disk: %v", err)
	}
}

// An unreadable record may hold someone's words: it is set aside, and the
// next message does not write over it.
func TestADamagedRecordIsSetAside(t *testing.T) {
	h := newHeldHarness(t)
	first, stop := h.daemon()
	id := h.create(first)
	h.send(first, id, "Alku", heldA)
	h.eventually("settled", func() bool { _, v := h.status(first, id); return v.State == "idle" && len(h.prompts()) == 1 })
	stop()
	name := filepath.Join(h.root, "pi-owners", id+unsentSuffix)
	if err := os.WriteFile(name, []byte(`{"schema_version":1,"messages":[{"text":"puolik`), 0600); err != nil {
		t.Fatal(err)
	}
	c, stopSecond := h.daemon()
	defer stopSecond()
	h.send(c, id, "Seuraava", heldB)
	h.eventually("settled", func() bool { return len(h.prompts()) == 2 })
	if b, err := os.ReadFile(name + ".damaged"); err != nil || !strings.Contains(string(b), "puolik") {
		t.Fatalf("damaged record: %q %v", b, err)
	}
}

// The message is refused while its record cannot be written: the text stays
// where the person wrote it.
func TestAMessageThatCannotBeKeptIsRefused(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.eventually("idle", func() bool { _, v := h.status(c, id); return v.State == "idle" })
	owners := filepath.Join(h.root, "pi-owners")
	if err := os.Chmod(owners, 0500); err != nil {
		t.Fatal(err)
	}
	w := h.send(c, id, "Ei talteen", heldA)
	_ = os.Chmod(owners, 0700)
	if w.Code != 503 || len(h.prompts()) != 0 {
		t.Fatalf("send without a record: %d %s, prompts %q", w.Code, w.Body.String(), h.prompts())
	}
	if w := h.send(c, id, "Ei talteen", heldA); w.Code != 200 {
		t.Fatalf("the same command again: %d %s", w.Code, w.Body.String())
	}
}

// A Pi that ends while Habitat lives on gives its queue back to the
// conversation too.
func TestAPiThatEndsLeavesItsMessageInTheConversation(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	if w := h.send(c, id, "Aloita", heldB); w.Code != 200 {
		t.Fatalf("opening prompt: %d %s", w.Code, w.Body.String())
	}
	// Use established history here: the first-write uncertainty cases
	// have their own restart test.
	h.eventually("idle with history", func() bool {
		_, v := h.status(c, id)
		return v.State == "idle" && len(h.userTexts(id)) == 1
	})
	h.setFile("prompt-exit", "1")
	h.send(c, id, "Katoava", heldA)
	h.eventually("shown as undelivered", func() bool {
		left := h.undelivered(c, id)
		return len(left) == 1 && left[0].Text == "Katoava" && left[0].Certain
	})
	if got := h.receipt(c, id, heldA); got != "kept" {
		t.Fatalf("receipt: %q", got)
	}
	h.setFile("prompt-exit", "")
	h.setFile("start-delay", "1")
	if w := h.resolve(c, id, heldA, "send"); w.Code != 200 {
		t.Fatalf("press: %d %s", w.Code, w.Body.String())
	}
	// The page knows no "held" outcome in a status, and would drop it whole.
	if _, v := h.status(c, id); v.State != "starting" || v.SendReceipt != "pending" {
		t.Fatalf("status while the pressed message waits: %+v", v)
	}
	h.eventually("delivered", func() bool { return h.receipt(c, id, heldA) == "accepted" })
}

// Stop takes back what waits, also what a restart brought back and Pi does
// not have again yet; none of it starts another turn.
func TestStopTakesBackRestoredMessagesNotYetQueued(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.eventually("idle", func() bool { _, v := h.status(c, id); return v.State == "idle" })
	h.setFile("prompt-hold", "1")
	defer h.setFile("prompt-hold", "")
	h.send(c, id, "Pitkä", heldA)
	h.eventually("running", func() bool { _, v := h.status(c, id); return v.State == "accepted" })
	c.mu.Lock()
	s := c.sessions[id]
	_ = c.keepUnsentLocked(s, unsentMessage{ID: heldB, Kind: "follow_up", Text: "Palautettu"}, nil)
	s.held, s.commands[heldB] = []heldMessage{{id: heldB, text: "Palautettu", kind: "follow_up", alone: true}}, true
	c.mu.Unlock()
	// The synthetic Pi answers nothing while its turn is held.
	time.AfterFunc(500*time.Millisecond, func() { _ = os.Remove(filepath.Join(h.root, "prompt-hold")) })
	w := h.post(func(w http.ResponseWriter, r *http.Request) { c.clearQueue(w, r, id) }, `{"command_id":"`+heldC+`","unanswered":true}`)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"returned":[{"message_id":"`+heldB+`","text":"Palautettu"}]`) {
		t.Fatalf("clear: %d %s", w.Code, w.Body.String())
	}
	c.mu.Lock()
	left, held := s.unsent.find(heldB), len(s.held)
	c.mu.Unlock()
	if left == nil || left.Problem != unsentUndelivered || !left.Taken || held != 0 || h.receipt(c, id, heldB) != "cancelled" || strings.Contains(strings.Join(h.prompts(), "|"), "Palautettu") {
		t.Fatalf("still waits: %+v, %d held, receipt %q, prompts %q", left, held, h.receipt(c, id, heldB), h.prompts())
	}
	if got := h.undelivered(c, id); len(got) != 1 || got[0].Text != "Palautettu" || !got[0].Certain {
		t.Fatalf("undelivered: %+v", got)
	}
}

// An answer Stop takes back keeps the question it answers: the returned copy
// names it, the stored copy still carries it for a later tab, and the
// conversation shows what was asked beside the not-delivered text.
func TestReturnedAnswerKeepsItsQuestion(t *testing.T) {
	h := newHeldHarness(t)
	c := &ConversationController{home: h.root}
	text := replyblock.Build("q1", "Which colour?", "Musta")
	for _, settled := range []bool{false, true} {
		m := unsentMessage{ID: heldB, Kind: "steer", Text: text, At: stamp(time.Now()), QuestionReply: true, Sent: newUnsentWrite(text, false, 0)}
		s := &conversation{id: heldA, commands: map[string]bool{heldB: true}, unsent: &unsentRecord{Messages: []unsentMessage{m}}}
		c.mu.Lock()
		if settled && !c.applyDeliveriesLocked(s, map[string]bool{m.Sent.Batch: true}) {
			t.Fatal("the delivered answer did not settle")
		}
		out, changed := c.keepReturnedLocked(s, []string{text}, "steer", unsentUndelivered)
		c.mu.Unlock()
		if !changed || len(out) != 1 || out[0].Text != "Musta" {
			t.Fatalf("settled=%v: returned %+v changed %v", settled, out, changed)
		}
		var wire struct {
			ReplyTo *struct {
				EntryKey string `json:"entry_key"`
				Excerpt  string `json:"excerpt"`
				Question bool   `json:"question"`
			} `json:"reply_to"`
		}
		if b, err := json.Marshal(out[0]); err != nil || json.Unmarshal(b, &wire) != nil {
			t.Fatalf("settled=%v: returned wire %v", settled, err)
		}
		r := wire.ReplyTo
		if r == nil || r.EntryKey != "q1" || r.Excerpt != "Which colour?" || !r.Question {
			t.Fatalf("settled=%v: reply target %+v", settled, r)
		}
		stored := s.unsent.find(out[0].MessageID)
		if stored == nil || stored.Text != text {
			t.Fatalf("settled=%v: stored copy lost the reply block: %+v", settled, stored)
		}
		view := s.undeliveredView(c.home)
		if len(view) != 1 || view[0]["question"] != "Which colour?" || view[0]["text"] != "Musta" {
			t.Fatalf("settled=%v: undelivered view %v", settled, view)
		}
	}
	offer := replyblock.Build("o1", `View you offered: "Sample view" (view_id vk3qzm7d2xw4a6b5c7e2f3g4h5j)`, "Open it")
	offerConv := &conversation{id: heldA, commands: map[string]bool{heldB: true}, unsent: &unsentRecord{Messages: []unsentMessage{{ID: heldB, Kind: "send", Text: offer, At: stamp(time.Now()), Sent: newUnsentWrite(offer, false, 0)}}}}
	c.mu.Lock()
	offerOut, _ := c.keepReturnedLocked(offerConv, []string{offer}, "send", unsentUndelivered)
	c.mu.Unlock()
	if len(offerOut) != 1 {
		t.Fatalf("offer returned %+v", offerOut)
	}
	var offerWire struct {
		ReplyTo *struct {
			EntryKey string `json:"entry_key"`
		} `json:"reply_to"`
	}
	if b, _ := json.Marshal(offerOut[0]); json.Unmarshal(b, &offerWire) != nil || offerWire.ReplyTo != nil {
		t.Fatalf("an offer reply came back as a message excerpt: %s", b)
	}
	if stored := offerConv.unsent.find(heldB); stored == nil || stored.Text != offer {
		t.Fatalf("offer stored copy %+v", stored)
	}
}

// A press while the agent works steers, and a clear takes it back for good.
// When Pi refuses the clear, the stop still starts nothing: it stands in the
// conversation.
func TestAStoppedTurnLeavesWhatWaitedForItsQueue(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	s := &conversation{id: heldA, rpc: stoppedRPC(), state: "idle", commands: map[string]bool{heldB: true}}
	c.mu.Lock()
	defer c.mu.Unlock()
	if err := c.keepUnsentLocked(s, unsentMessage{ID: heldB, Kind: "steer", Text: "Ohjaus"}, nil); err == nil {
		s.held = []heldMessage{{id: heldB, text: "Ohjaus", kind: "steer", alone: true}, {id: heldC, text: "Tavallinen"}}
	}
	c.leaveQueuedLocked(s)
	left := s.undeliveredView(c.home)
	if len(s.held) != 1 || s.held[0].id != heldC || len(left) != 1 || left[0]["text"] != "Ohjaus" || s.receipts[heldB] != "kept" {
		t.Fatalf("held %+v, undelivered %v, receipts %v", s.held, left, s.receipts)
	}
}

// The sender of a message that arrived just before the restart learns so
// from its key, while another still waits.
func TestADeliveredAgentMessagesKeyAnswersAfterARestart(t *testing.T) {
	h := newHeldHarness(t)
	first, stop := h.daemon()
	id := h.create(first)
	h.eventually("idle", func() bool { _, v := h.status(first, id); return v.State == "idle" })
	if code, reply := h.agentFollowUp(first, id, "Tee yhteenveto."); code != 200 {
		t.Fatalf("agent message: %d %v", code, reply)
	}
	h.eventually("settled", func() bool { _, v := h.status(first, id); return v.State == "idle" && len(h.prompts()) == 1 })
	stop()
	b, _ := json.Marshal(unsentRecord{SchemaVersion: 1, Stopped: stamp(time.Now()),
		Messages: []unsentMessage{{ID: heldB, Kind: "follow_up", Text: "Odottaa", At: stamp(time.Now())}},
		Settled:  []unsentMessage{{ID: neverStartedKey, Kind: "send", At: stamp(time.Now())}}})
	if err := os.WriteFile(filepath.Join(h.root, "pi-owners", id+unsentSuffix), b, 0600); err != nil {
		t.Fatal(err)
	}
	c, stopSecond := h.daemon()
	defer stopSecond()
	if code, reply := h.agentFollowUp(c, id, "Tee yhteenveto."); code != 200 || reply["outcome"] != "accepted" {
		t.Fatalf("repeat of a delivered key: %d %v", code, reply)
	}
}

// A planned stop hands on what was waiting. A crash leaves that same
// message with its writer, outside the dispatch queue.
func TestAParticipantsMessageSurvivesARestart(t *testing.T) {
	for _, crash := range []bool{false, true} {
		f := newGuestTurnFixture(t)
		f.c.mu.Lock()
		f.s.runActive = true
		f.c.mu.Unlock()
		if _, status, code := f.c.holdParticipantMessage(memberConv, ville, guestmessage.Send{Text: "Muistakaa liite"}); status != 0 {
			t.Fatal(status, code)
		}
		f.c.mu.Lock()
		f.c.closed = true
		companion := f.s.rpc
		if !crash {
			f.s.rpc = stoppedRPC() // the planned stop already reaped its Pi
		}
		f.c.mu.Unlock()
		if !crash {
			f.c.stopUnsent(f.s, false)
		}
		// The fixture's Pi was not started through the browser's own launch.
		origin, _ := json.Marshal(browserOrigin{Workspace: "ws_12345678", Cwd: f.s.cwd})
		if err := os.WriteFile(filepath.Join(f.c.home, "pi-owners", memberConv+".lock"), origin, 0600); err != nil {
			t.Fatal(err)
		}
		next := &ConversationController{home: f.c.home, cfg: f.c.cfg, runtime: f.c.runtime, sessions: map[string]*conversation{}}
		next.restoreUnsent()
		s := next.sessions[memberConv]
		if s == nil || s.restored == crash {
			t.Fatalf("crash=%v: restored %+v", crash, s)
		}
		rows := guestQueueView(s, true)
		want := "held"
		if crash {
			want = "undelivered"
		}
		if len(rows) != 1 || rows[0]["text"] != "Muistakaa liite" || rows[0]["subject"] != ville.Subject || rows[0]["state"] != want || (len(s.guestHeld) != 0) == crash {
			t.Fatalf("crash=%v: rows=%v queue=%v", crash, rows, s.guestHeld)
		}
		if crash {
			// A later planned restart must not turn it back into a send.
			next.stopUnsent(s, false)
			delete(next.sessions, memberConv)
			next.restoreUnsent()
			s = next.sessions[memberConv]
			if rows := guestQueueView(s, true); len(rows) != 1 || rows[0]["state"] != "undelivered" || s.restored || len(s.guestHeld) != 0 {
				t.Fatalf("planned stop changed undelivered: %v", rows)
			}
		} else {
			// Simulate the restored wake making the successor Pi idle.
			s.rpc, s.state, s.dead = companion, "idle", false
			f.s, f.c = s, next
			f.mu.Lock()
			f.already = true // the fixture need not start a turn to prove delivery
			f.mu.Unlock()
			f.deliver(t)
			f.deliver(t)
			seen := f.seen()
			if len(seen) != 1 || seen[0]["message"].(map[string]any)["message_id"] != rows[0]["message_id"] {
				t.Fatalf("planned restart delivered %v", seen)
			}
		}
	}
}

func TestUndeliveredStatusMatchesItsContract(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	s := &conversation{id: heldA, unsent: &unsentRecord{Messages: []unsentMessage{
		{ID: heldB, Kind: "steer", Text: "Viesti", At: stamp(time.Now()), Problem: unsentUndelivered},
		{ID: heldC, Kind: "answer", Text: "Sininen", Question: "Mikä väri?", At: stamp(time.Now()), Problem: unsentUnknown},
		{ID: heldD, Kind: "bash", Text: "!ls", At: stamp(time.Now()), Problem: unsentUnknown},
		{ID: heldE, Kind: "steer", Text: "Vielä matkalla", At: stamp(time.Now())},
	}}}
	list := s.undeliveredView(c.home)
	if len(list) != 3 {
		t.Fatalf("list: %v", list)
	}
	if got := answerMessage(s.unsent.Messages[1]); got != "> Mikä väri?\n\nSininen" {
		t.Fatalf("answer as a message: %q", got)
	}
	cmd := exec.Command(testpython.Validator(t), "-c", `import sys,runpy,json; m=runpy.run_path('../../scripts/validate-contracts.py'); m['Draft202012Validator']({'$ref':m['schemas']['pi-held.schema.json']['$id']+'#/$defs/undeliveredList'},registry=m['registry'],format_checker=m['format_checker']).validate(json.load(sys.stdin))`)
	cmd.Stdin = strings.NewReader(mustJSON(list))
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("schema: %s: %v", out, err)
	}
}

// A send that replaces returned texts takes their place in the same record
// write; if another tab already sent or removed one, it writes nothing.
func TestASendReplacesUndeliveredTextsAtomically(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	s := &conversation{id: heldA, rpc: stoppedRPC(), state: "idle", commands: map[string]bool{}}
	c.sessions[heldA] = s
	c.mu.Lock()
	defer c.mu.Unlock()
	if err := c.keepUnsentLocked(s, unsentMessage{ID: heldB, Kind: "steer", Text: "Old", At: stamp(time.Now()), Problem: unsentUndelivered, Taken: true}, nil); err != nil {
		t.Fatal(err)
	}
	if err := c.keepAdmittedUnsentLocked(s, unsentMessage{ID: heldC, Kind: "send", Text: "New", At: stamp(time.Now())}, nil, []string{heldB}); err != nil {
		t.Fatalf("replace: %v", err)
	}
	if s.unsent.find(heldB) != nil || s.unsent.find(heldC) == nil {
		t.Fatalf("replace kept the old or lost the new: %+v", s.unsent.Messages)
	}
	if err := c.keepAdmittedUnsentLocked(s, unsentMessage{ID: heldD, Kind: "send", Text: "Again", At: stamp(time.Now())}, nil, []string{heldB}); !errors.Is(err, errReplacesGone) {
		t.Fatalf("replacing a gone message: %v", err)
	}
	if s.unsent.find(heldD) != nil {
		t.Fatalf("a refused replace wrote the new message: %+v", s.unsent.Messages)
	}
}

// Replaces is read from the decoded body and belongs only to the browser
// route: a malformed, repeated or agent-supplied list is refused before any
// admission.
func TestReplacesIsValidatedFromTheDecodedBody(t *testing.T) {
	c := &ConversationController{}
	id := "12345678-1234-4123-8123-000000000001"
	cases := []struct {
		name  string
		body  string
		agent *agentMessage
	}{
		{"malformed", `{"message":"x","command_id":"` + id + `","replaces":["bad"]}`, nil},
		{"duplicate", `{"message":"x","command_id":"` + id + `","replaces":["` + id + `","` + id + `"]}`, nil},
		{"agent route", `{"message":"x","command_id":"` + id + `","replaces":["` + id + `"]}`, &agentMessage{}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest("POST", "http://unix/send", strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			c.admitMessage(w, req, ownershipTestID, "send", true, tc.agent)
			if w.Code != 400 || !strings.Contains(w.Body.String(), `"invalid_request"`) {
				t.Fatalf("%s: %d %s", tc.name, w.Code, w.Body.String())
			}
		})
	}
}

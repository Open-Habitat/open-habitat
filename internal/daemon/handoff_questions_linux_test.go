//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

func TestMovedQuestionKeepsKeyAndRecordsDestination(t *testing.T) {
	const stamp = "2026-12-17T10:00:00Z"
	const from = "11111111-1111-4111-8111-111111111111"
	const to = "22222222-2222-4222-8222-222222222222"
	const handoff = "33333333-3333-4333-8333-333333333333"
	view := "v" + strings.Repeat("a", 26)
	openRaw, err := json.Marshal(map[string]any{
		"type": "custom", "id": "new-entry", "parentId": nil, "timestamp": stamp, "customType": openQuestionType,
		"data": map[string]any{
			"schema_version": 1, "action": "open", "entry_key": "q1", "opened_at": "2026-12-16T09:00:00Z",
			"moved_from": from, "handoff_id": handoff, "text": "Which day?", "options": []string{"Tuesday", "Wednesday"},
			"details": "Pick one.", "effects": []string{"", "Midweek."}, "recommended": 1,
			"ready": []map[string]string{{"question": "Can both work?", "answer": "Yes."}}, "offers": []string{view},
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	openText := string(openRaw) + "\n"
	questions := scanBranch([]byte(openText)).questions
	if len(questions) != 1 {
		t.Fatalf("moved question missing: %+v", questions)
	}
	q := questions[0]
	if q.EntryKey != "q1" || q.OpenedAt != "2026-12-16T09:00:00Z" || q.Text != "Which day?" ||
		len(q.Options) != 2 || q.Details != "Pick one." || len(q.Effects) != 2 || q.Recommended == nil || *q.Recommended != 1 ||
		len(q.Ready) != 1 || len(q.Offers) != 1 || q.Offers[0] != view {
		t.Fatalf("moved question lost facts: %+v", q)
	}
	closeRaw, _ := json.Marshal(map[string]any{
		"type": "custom", "id": "close1", "parentId": "new-entry", "timestamp": stamp, "customType": openQuestionType,
		"data": map[string]any{"schema_version": 1, "action": "close", "entry_key": "q1", "moved_to": to, "reason": "moved", "handoff_id": handoff},
	})
	closeText := string(closeRaw) + "\n"
	if after := scanBranch([]byte(openText + closeText)).questions; len(after) != 0 {
		t.Fatalf("moved question stayed open on source: %+v", after)
	}
	var entry nativeEntry
	if err := json.Unmarshal(closeRaw, &entry); err != nil {
		t.Fatal(err)
	}
	entry.Raw = closeRaw
	got := nativeBlocks(entry)
	inline(nil, &got)
	if got.EntryType != "question_moved" || got.QuestionMoved == nil || got.QuestionMoved.To != to {
		t.Fatalf("moved close has no destination marker: %+v", got)
	}
}

func TestHandoffMovesOpenQuestionsAndArchivesSource(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-state", "finished")
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Fixture: open questions")
	sourcePath := c.nativePathForQuestion(from)
	before, ok := openQuestionsAt(sourcePath, c.cfg.UID)
	if !ok || len(before) != 2 {
		t.Fatalf("source questions: %v %+v", ok, before)
	}
	keys := []string{before[0].EntryKey, before[1].EntryKey}
	const key = "22222222-2222-4222-8222-222222222230"
	handoffTestOffer(t, h, c, from, key)
	started := handoffStartRequest(t, c, from, key, nil)
	if started.Code != 200 {
		t.Fatalf("handoff start: %d %s", started.Code, started.Body.String())
	}
	h.eventually("source archived after moving its questions", func() bool {
		state, err := loadVisibility(h.root)
		return err == nil && archiveFact(state, nil, "pi:"+from) == "archived" && handoffAnnotation(state, from).Archived
	})
	state, err := loadVisibility(h.root)
	if err != nil {
		t.Fatal(err)
	}
	to := handoffAnnotation(state, from).To
	destPath := c.nativePathForQuestion(to)
	after, ok := openQuestionsAt(destPath, c.cfg.UID)
	if !ok || len(after) != 2 {
		t.Fatalf("successor questions: %v %+v", ok, after)
	}
	for i, q := range after {
		want := before[i]
		if q.EntryKey != want.EntryKey || q.Text != want.Text || q.OpenedAt != want.OpenedAt ||
			strings.Join(q.Options, "|") != strings.Join(want.Options, "|") ||
			q.Details != want.Details || (q.Recommended == nil) != (want.Recommended == nil) ||
			len(q.Offers) != len(want.Offers) || len(q.Ready) != len(want.Ready) {
			t.Fatalf("successor question %d = %+v, want %+v", i, q, want)
		}
	}
	if remaining, ok := openQuestionsAt(sourcePath, c.cfg.UID); !ok || len(remaining) != 0 {
		t.Fatalf("source kept open questions: %v %+v", ok, remaining)
	}
	sourceBytes, err := os.ReadFile(sourcePath)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(sourceBytes), `"moved_to": "`+to+`"`) || !strings.Contains(string(sourceBytes), `"reason": "moved"`) {
		t.Fatalf("source close did not name where the questions went: %s", sourceBytes)
	}
	openingLog, err := os.ReadFile(filepath.Join(h.root, "handoff-opening.log"))
	if err != nil {
		t.Fatal(err)
	}
	var opening struct {
		OpenQuestions []handoffOpeningQuestion `json:"open_questions"`
	}
	first := strings.Split(strings.TrimSpace(string(openingLog)), "\n")[0]
	if err := json.Unmarshal([]byte(first), &opening); err != nil || len(opening.OpenQuestions) != 2 ||
		opening.OpenQuestions[0].EntryKey != keys[0] || opening.OpenQuestions[1].EntryKey != keys[1] {
		t.Fatalf("opening did not name moved questions: %s (%v)", openingLog, err)
	}
}

func TestHandoffFailedOpeningLeavesQuestionsOnSource(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("handoff-no-proof", "1")
	previous := handoffProofTimeout
	handoffProofTimeout = 900 * time.Millisecond
	defer func() { handoffProofTimeout = previous }()
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Fixture: open questions")
	sourcePath := c.nativePathForQuestion(from)
	before, ok := openQuestionsAt(sourcePath, c.cfg.UID)
	if !ok || len(before) != 2 {
		t.Fatalf("source questions: %v %+v", ok, before)
	}
	const key = "22222222-2222-4222-8222-222222222231"
	handoffTestOffer(t, h, c, from, key)
	if started := handoffStartRequest(t, c, from, key, nil); started.Code != 200 {
		t.Fatalf("handoff start: %d %s", started.Code, started.Body.String())
	}
	h.eventually("failed opening reported source kept", func() bool {
		state, err := loadVisibility(h.root)
		link := handoffAnnotation(state, from)
		c.mu.Lock()
		attempt := c.sessions[from] != nil && c.sessions[from].handoff != nil
		c.mu.Unlock()
		return err == nil && link.To != "" && !link.Archived && !attempt && archiveFact(state, nil, "pi:"+from) == "active"
	})
	after, ok := openQuestionsAt(sourcePath, c.cfg.UID)
	if !ok || len(after) != 2 || after[0].EntryKey != before[0].EntryKey || after[1].EntryKey != before[1].EntryKey {
		t.Fatalf("failed handoff moved source questions: %v %+v", ok, after)
	}
	state, err := loadVisibility(h.root)
	if err != nil {
		t.Fatal(err)
	}
	destPath := c.nativePathForQuestion(handoffAnnotation(state, from).To)
	if destPath != "" {
		if moved, ok := openQuestionsAt(destPath, c.cfg.UID); ok && len(moved) != 0 {
			t.Fatalf("failed handoff left questions on successor: %+v", moved)
		}
	}
}

func TestHandoffRecoveryMovesQuestionsWithoutLivePi(t *testing.T) {
	home := t.TempDir()
	cwd := filepath.Join(home, "src", "project")
	root := filepath.Join(home, ".pi", "agent", "sessions")
	for _, d := range []string{cwd, root} {
		if err := os.MkdirAll(d, 0700); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	const from = "11111111-1111-4111-8111-111111111121"
	const to = "22222222-2222-4222-8222-222222222221"
	const key = "33333333-3333-4333-8333-333333333321"
	now := time.Now().UTC()
	sourcePath := filepath.Join(root, "source.jsonl")
	sourceBody := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n", from, cwd) +
		`{"type":"message","id":"m1","message":{"role":"user","content":"saved"}}` + "\n" +
		fmt.Sprintf(`{"type":"custom","id":"q1","parentId":"m1","timestamp":%q,"customType":"oh-open-question","data":{"schema_version":1,"action":"open","text":"Which day?","options":["Tuesday"]}}`+"\n", now.Format(time.RFC3339Nano)) +
		fmt.Sprintf(`{"type":"custom","id":"q2","parentId":"q1","timestamp":%q,"customType":"oh-open-question","data":{"schema_version":1,"action":"open","text":"What budget?"}}`+"\n", now.Format(time.RFC3339Nano))
	if err := os.WriteFile(sourcePath, []byte(sourceBody), 0600); err != nil {
		t.Fatal(err)
	}
	destPath := filepath.Join(root, "dest.jsonl")
	destBody := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n", to, cwd) +
		fmt.Sprintf(`{"type":"custom_message","id":"opening","parentId":null,"customType":"oh-conversation-handoff","display":true,"content":"Synthetic","details":{"id":%q}}`+"\n", key)
	if err := os.WriteFile(destPath, []byte(destBody), 0600); err != nil {
		t.Fatal(err)
	}
	fd, err := unix.Open(cwd, unix.O_PATH|unix.O_DIRECTORY, 0)
	if err != nil {
		t.Fatal(err)
	}
	info, err := stat(fd)
	unix.Close(fd)
	if err != nil {
		t.Fatal(err)
	}
	const wsid = "ws_12345678"
	c := &ConversationController{writerProc: t.TempDir(), home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{}}
	c.discover = func(transport.Config) Discovery {
		return Discovery{State: "present", Entries: []Workspace{{Name: "project", Kind: "directory", WorkspaceID: wsid, dev: uint64(info.Dev), ino: info.Ino}}}
	}
	ownerLock, err := acquirePiOwnership(home, from)
	if err != nil {
		t.Fatal(err)
	}
	if err := ownerLock.markBrowser(wsid, cwd); err != nil {
		t.Fatal(err)
	}
	_ = ownerLock.release()
	link := handoffLink{From: from, To: to, Key: key, Began: now.Format(time.RFC3339Nano)}
	offer := handoffOffer{handoffOfferRequest: handoffOfferRequest{Key: key, Title: "Next", Preview: "Review", Prompt: "Synthetic opening"}}
	state, err := loadVisibility(home)
	if err != nil {
		t.Fatal(err)
	}
	if putHandoff(state, link) != nil || putHandoffOffers(state, from, handoffOffers{Offer: &offer}) != nil || saveVisibility(home, state) != nil {
		t.Fatal("persist unfinished handoff")
	}
	c.recoverHandoffs(context.Background())
	after, err := loadVisibility(home)
	if err != nil || archiveFact(after, nil, "pi:"+from) != "archived" || !handoffAnnotation(after, from).Archived {
		t.Fatalf("recovery did not archive: %+v %v", after.Conversations, err)
	}
	open, ok := openQuestionsAt(destPath, c.cfg.UID)
	if !ok || len(open) != 2 || open[0].EntryKey != "q1" || open[0].Text != "Which day?" || open[1].EntryKey != "q2" || open[1].Text != "What budget?" {
		t.Fatalf("recovery did not move questions to successor: %v %+v", ok, open)
	}
	destBytes, err := os.ReadFile(destPath)
	if err != nil || !strings.Contains(string(destBytes), `"options":[]`) {
		t.Fatalf("recovered question without options was not an empty array: %s (%v)", destBytes, err)
	}
	if remaining, ok := openQuestionsAt(sourcePath, c.cfg.UID); !ok || len(remaining) != 0 {
		t.Fatalf("recovery left question open on source: %v %+v", ok, remaining)
	}
}

func TestHandoffAnswerReachesSuccessorOnceAcrossTheSwitch(t *testing.T) {
	t.Run("prompt settles before acknowledgement", func(t *testing.T) { testMovedAnswer(t, false) })
	t.Run("prompt rejected", func(t *testing.T) { testMovedAnswer(t, true) })
}

func testMovedAnswer(t *testing.T, reject bool) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-state", "finished")
	h.setFile("handoff-proof-hold", "1")
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Fixture: open questions")
	sourcePath := c.nativePathForQuestion(from)
	before, ok := openQuestionsAt(sourcePath, c.cfg.UID)
	if !ok || len(before) != 2 {
		t.Fatalf("source questions: %v %+v", ok, before)
	}
	questionKey, secondQuestionKey := before[0].EntryKey, before[1].EntryKey
	const offerKey = "22222222-2222-4222-8222-222222222232"
	handoffTestOffer(t, h, c, from, offerKey)
	if started := handoffStartRequest(t, c, from, offerKey, nil); started.Code != 200 {
		t.Fatalf("handoff start: %d %s", started.Code, started.Body.String())
	}
	answer := func(id, command, key, text string) *httptest.ResponseRecorder {
		body, _ := json.Marshal(map[string]any{
			"message": text, "command_id": command,
			"reply_to": map[string]any{"entry_key": key},
		})
		return h.post(func(w http.ResponseWriter, r *http.Request) { c.sendKind(w, r, id, "send") }, string(body))
	}
	const firstCommand = "aaaaaaaa-0000-4000-8000-0000000000a1"
	if w := answer(from, firstCommand, questionKey, "Tuesday, just before the switch."); w.Code != 200 || !strings.Contains(w.Body.String(), `"state":"pending"`) {
		t.Fatalf("answer before switch was not held for successor: %d %s", w.Code, w.Body.String())
	}
	if w := answer(from, firstCommand, questionKey, "Tuesday, just before the switch."); w.Code != 200 || !strings.Contains(w.Body.String(), `"state":"pending"`) {
		t.Fatalf("resending a held answer was not observed as pending: %d %s", w.Code, w.Body.String())
	}
	h.setFile("handoff-proof-hold", "")
	h.eventually("source archived with question moved", func() bool {
		state, err := loadVisibility(h.root)
		return err == nil && archiveFact(state, nil, "pi:"+from) == "archived" && handoffAnnotation(state, from).Archived
	})
	state, err := loadVisibility(h.root)
	if err != nil {
		t.Fatal(err)
	}
	to := handoffAnnotation(state, from).To
	destPath := c.nativePathForQuestion(to)
	h.eventually("held answer reached successor", func() bool {
		b, err := os.ReadFile(destPath)
		return err == nil && strings.Contains(string(b), "Tuesday, just before the switch.")
	})
	// An answer typed in the old conversation after the switch follows the
	// same question to the successor.
	h.eventually("successor idle after first answer", func() bool {
		c.mu.Lock()
		s := c.sessions[to]
		idle := s != nil && s.settled && handoffIdle(s)
		c.mu.Unlock()
		return idle
	})
	// The successor has started another turn but Pi has not answered the
	// prompt RPC yet. The archived address must still admit the moved answer.
	h.setFile("prompt-ack-hold", "1")
	defer h.setFile("prompt-ack-hold", "")
	if reject {
		h.setFile("prompt-reject", "1")
	} else {
		h.setFile("prompt-hold", "1")
		defer h.setFile("prompt-hold", "")
	}
	const successorCommand = "aaaaaaaa-0000-4000-8000-0000000000a3"
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.sendKind(w, r, to, "send") },
		fmt.Sprintf(`{"message":"Work in the successor","command_id":%q}`, successorCommand)); w.Code != 200 {
		t.Fatalf("start work in successor: %d %s", w.Code, w.Body.String())
	}
	if reject {
		h.eventually("Pi has a rejection waiting", func() bool {
			_, err := os.Stat(filepath.Join(h.root, "prompt-reject-seen"))
			return err == nil
		})
	} else {
		h.eventually("successor running before Pi acknowledges", func() bool {
			c.mu.Lock()
			defer c.mu.Unlock()
			s := c.sessions[to]
			return s != nil && s.state == "pending" && s.runActive
		})
	}
	const secondCommand = "aaaaaaaa-0000-4000-8000-0000000000a2"
	for range 2 {
		if w := answer(from, secondCommand, secondQuestionKey, "Wednesday, just after the switch."); w.Code != 200 {
			t.Fatalf("answer after switch: %d %s", w.Code, w.Body.String())
		}
	}
	h.setFile("prompt-reject", "")
	h.setFile("prompt-hold", "")
	h.setFile("prompt-ack-hold", "")
	if reject {
		h.eventually("rejected prompt has a definite receipt", func() bool {
			c.mu.Lock()
			defer c.mu.Unlock()
			return c.sessions[to].receipts[successorCommand] == "rejected"
		})
	}
	h.eventually("later answer reached successor", func() bool {
		b, err := os.ReadFile(destPath)
		return err == nil && strings.Contains(string(b), "Wednesday, just after the switch.")
	})
	destBytes, _ := os.ReadFile(destPath)
	sourceBytes, _ := os.ReadFile(sourcePath)
	if strings.Count(string(destBytes), "Tuesday, just before the switch.") != 1 || strings.Count(string(destBytes), "Wednesday, just after the switch.") != 1 {
		t.Fatalf("successor did not receive each answer once: %s", destBytes)
	}
	if strings.Contains(string(sourceBytes), "just before the switch.") || strings.Contains(string(sourceBytes), "just after the switch.") {
		t.Fatalf("source received an answer meant for successor: %s", sourceBytes)
	}
}

func TestPendingHandoffAnswerFallsBackToSourceWhenSuccessorRefuses(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-state", "finished")
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Fixture: open questions")
	sourcePath := c.nativePathForQuestion(from)
	open, ok := openQuestionsAt(sourcePath, c.cfg.UID)
	if !ok || len(open) == 0 {
		t.Fatalf("source questions: %v %+v", ok, open)
	}
	o := &handoffAttempt{pendingAnswers: []handoffPendingAnswer{{
		CommandID: "aaaaaaaa-0000-4000-8000-0000000000b1",
		Message:   "Answer after a failed start.", EntryKey: open[0].EntryKey,
	}, {
		CommandID: "aaaaaaaa-0000-4000-8000-0000000000b2",
		Message:   "Second answer after a failed start.", EntryKey: open[1].EntryKey,
	}}}
	c.flushHandoffAnswers(o, "99999999-9999-4999-8999-999999999999", from, true)
	h.eventually("both fallback answers reached source", func() bool {
		b, err := os.ReadFile(sourcePath)
		return err == nil && strings.Contains(string(b), "Answer after a failed start.") &&
			strings.Contains(string(b), "Second answer after a failed start.")
	})
	c.mu.Lock()
	left := len(o.pendingAnswers)
	c.mu.Unlock()
	if left != 0 {
		t.Fatalf("pending answers not drained after fallback: %d", left)
	}
}

func TestHandoffHoldsAnswerWhileSuccessorStarts(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-state", "finished")
	h.setFile("start-delay", "2")
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Fixture: open questions")
	sourcePath := c.nativePathForQuestion(from)
	before, ok := openQuestionsAt(sourcePath, c.cfg.UID)
	if !ok || len(before) != 2 {
		t.Fatalf("source questions: %v %+v", ok, before)
	}
	const offerKey = "22222222-2222-4222-8222-222222222233"
	handoffTestOffer(t, h, c, from, offerKey)
	result := make(chan *httptest.ResponseRecorder, 1)
	go func() { result <- handoffStartRequest(t, c, from, offerKey, nil) }()
	var to string
	h.eventually("successor starting while the source attempt is unclaimed", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		for id, s := range c.sessions {
			if id != from && s.handoffOpening && s.state == "starting" {
				to = id
			}
		}
		source := c.sessions[from]
		return to != "" && source != nil && source.handoff != nil && source.handoff.starting && !source.handoff.claimed
	})
	const command = "aaaaaaaa-0000-4000-8000-0000000000c1"
	body, _ := json.Marshal(map[string]any{
		"message": "Tuesday, while the new Pi starts.", "command_id": command,
		"reply_to": map[string]any{"entry_key": before[0].EntryKey},
	})
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.sendKind(w, r, from, "send") }, string(body)); w.Code != 200 || !strings.Contains(w.Body.String(), `"state":"pending"`) {
		t.Fatalf("answer during start was not held: %d %s", w.Code, w.Body.String())
	}
	h.setFile("start-delay", "")
	var started *httptest.ResponseRecorder
	select {
	case started = <-result:
	case <-time.After(15 * time.Second):
		t.Fatal("handoff start did not finish")
	}
	if started.Code != 200 {
		t.Fatalf("handoff start after held answer: %d %s", started.Code, started.Body.String())
	}
	destPath := c.nativePathForQuestion(to)
	h.eventually("held answer reached successor", func() bool {
		b, err := os.ReadFile(destPath)
		return err == nil && strings.Contains(string(b), "Tuesday, while the new Pi starts.")
	})
	destBytes, _ := os.ReadFile(destPath)
	sourceBytes, _ := os.ReadFile(sourcePath)
	if strings.Count(string(destBytes), "Tuesday, while the new Pi starts.") != 1 {
		t.Fatalf("successor did not receive the answer once: %s", destBytes)
	}
	if strings.Contains(string(sourceBytes), "Tuesday, while the new Pi starts.") {
		t.Fatalf("source took an answer meant for successor: %s", sourceBytes)
	}
}

//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/replyblock"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestOpenQuestionsFollowActiveNativeBranch(t *testing.T) {
	const stamp = "2026-12-17T10:00:00Z"
	line := func(id, parent, kind string, payload map[string]any) string {
		t.Helper()
		payload["id"], payload["parentId"], payload["type"], payload["timestamp"] = id, parent, kind, stamp
		b, err := json.Marshal(payload)
		if err != nil {
			t.Fatal(err)
		}
		return string(b) + "\n"
	}
	question := func(id, parent, text string) string {
		return line(id, parent, "custom", map[string]any{"customType": openQuestionType, "data": map[string]any{
			"schema_version": 1, "action": "open", "text": text, "options": []string{"Tuesday", "Wednesday"},
		}})
	}
	message := func(id, parent, role, text string) string {
		return line(id, parent, "message", map[string]any{"message": map[string]any{"role": role, "content": text, "stopReason": "stop"}})
	}
	a := question("q1", "", "Which day?")
	unrelated := message("msg", "q1", "user", "Please keep working meanwhile.")
	b := question("q2", "msg", "When should we start?")
	progress := message("progress", "q2", "assistant", "The comparisons are ready.")
	answer := message("answer", "progress", "user", replyblock.Build("q1", "Which day?", "Tuesday."))
	close := line("close", "answer", "custom", map[string]any{"customType": openQuestionType, "data": map[string]any{
		"schema_version": 1, "action": "close", "entry_key": "q2",
	}})
	cut := func(content string) string {
		return line("cut", "answer", "message", map[string]any{"message": map[string]any{
			"role": "assistant", "stopReason": "aborted", "content": content,
		}})
	}
	for _, tc := range []struct{ name, branch, keys string }{
		{"progress doesn't retire questions", a + unrelated + b + progress, "q1,q2"},
		{"quoted answer closes just its question", a + unrelated + b + progress + answer, "q2"},
		{"aborted before output reopens the question", a + unrelated + b + progress + answer + cut(""), "q1,q2"},
		{"aborted with output doesn't reopen the question", a + unrelated + b + progress + answer + cut("I checked."), "q2"},
		{"a later abort doesn't reopen the question", a + unrelated + b + progress + answer + message("replied", "answer", "assistant", "Done.") + line("later", "replied", "message", map[string]any{"message": map[string]any{"role": "assistant", "stopReason": "aborted", "content": ""}}), "q2"},
		{"agent withdraws remaining question", a + unrelated + b + progress + answer + close, ""},
		{"rewind removes later changes", a + unrelated + b + progress + answer + close + message("revisit", "msg", "user", "Another topic."), "q1"},
		{"malformed question never opens", a + question("bad", "q1", strings.Repeat("a", 481)), "q1"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var keys []string
			for _, q := range scanBranch([]byte(tc.branch)).questions {
				keys = append(keys, q.EntryKey)
				if q.OpenedAt != stamp || len(q.Options) != 2 {
					t.Fatalf("lost metadata: %+v", q)
				}
			}
			if got := strings.Join(keys, ","); got != tc.keys {
				t.Fatalf("open questions = %q; want %q", got, tc.keys)
			}
		})
	}
	var entry nativeEntry
	if err := json.Unmarshal([]byte(a), &entry); err != nil {
		t.Fatal(err)
	}
	entry.Raw = []byte(a)
	got := nativeBlocks(entry)
	inline(nil, &got)
	if got.EntryType != "open_question" || got.Content.Text != "Which day?" {
		t.Fatalf("question has no transcript anchor: %+v", got)
	}
}

func TestQuestionPageProjectionKeepsNativeSummaryAndBoundsExtras(t *testing.T) {
	const stamp = "2026-12-17T10:00:00Z"
	view := "v" + strings.Repeat("a", 26)
	entry := func(offers []string, details any) questionChange {
		t.Helper()
		raw, err := json.Marshal(map[string]any{"customType": openQuestionType, "data": map[string]any{
			"schema_version": 1, "action": "open", "text": "Delete the backups?", "options": []string{"Keep"},
			"details": details, "effects": []string{"Keep both."}, "recommended": 0,
			"ready": []preparedAnswer{{Question: "What is inside?", Answer: "Two sample archives."}}, "offers": offers,
		}})
		if err != nil {
			t.Fatal(err)
		}
		q, ok := readQuestionChange(nativeEntry{ID: "question", Type: "custom", Timestamp: stamp, Raw: raw})
		if !ok || q.Text != "Delete the backups?" {
			t.Fatalf("optional details corrupted the summary: %+v", q)
		}
		return q
	}
	q := entry([]string{view}, "Keep the <sample> backups.")
	if q.Recommended == nil || *q.Recommended != 0 || q.Offers[0] != view || len(q.Ready) != 1 || q.Effects[0] != "Keep both." {
		t.Fatalf("valid details lost: %+v", q)
	}
	for _, bad := range []questionChange{entry([]string{view, view}, "duplicate"), entry([]string{"../outside"}, "invalid"), entry([]string{view}, strings.Repeat("界", 1334)), entry([]string{view}, 4)} {
		if bad.Details != "" || len(bad.Offers) != 0 {
			t.Fatalf("invalid details reached the view: %+v", bad)
		}
	}
	branch := []openQuestion{q.openQuestion, q.openQuestion}
	encoded, _ := json.Marshal(q.openQuestion)
	budget := len(encoded)
	pending := map[string]string{q.EntryKey: "Keep the backups."}
	off := snapshotQuestions(branch, false, &budget, pending)
	if off[0].Details != "" || off[0].Offers != nil || off[0].PendingAnswer != nil || budget != len(encoded) {
		t.Fatalf("details leaked while off: %+v", off)
	}
	on := snapshotQuestions(branch, true, &budget, pending)
	if on[0].Details != q.Details || on[1].Details != "" || on[1].Text != q.Text || budget != 0 || branch[1].Details != q.Details || on[0].PendingAnswer == nil || *on[0].PendingAnswer != "" || branch[0].PendingAnswer != nil {
		t.Fatalf("budget changed cached native facts or lost a summary: %+v", on)
	}
}

func TestOpenQuestionsOpenedBeforeThePersonsTurnAreMarked(t *testing.T) {
	stamp := func(at string) openQuestion {
		return openQuestion{questionSummary: questionSummary{EntryKey: at, OpenedAt: "2030-01-01T00:" + at + ":00Z", Text: "q"}}
	}
	questions := []openQuestion{
		stamp("01"), stamp("03"), {questionSummary: questionSummary{EntryKey: "w", OpenedAt: "2030-01-01T00:00:00Z", Text: "w"}, questionThread: questionThread{Withdrawn: "no"}},
	}
	turnAt, _ := time.Parse(time.RFC3339, "2030-01-01T00:02:00Z")
	markQuestionsBeforeTurn(questions, turnAt.UnixMilli())
	if !questions[0].BeforeTurn || questions[1].BeforeTurn || questions[2].BeforeTurn {
		t.Fatalf("marked questions: %+v", questions)
	}
	raw, _ := json.Marshal(questions)
	var wire []map[string]any
	if json.Unmarshal(raw, &wire) != nil || wire[0]["before_turn"] != true || wire[1]["before_turn"] != nil || wire[2]["before_turn"] != nil {
		t.Fatalf("wire: %s", raw)
	}
	markQuestionsBeforeTurn(questions[:1], 0)
	if questions[1].BeforeTurn {
		t.Fatal("marked without a known turn start")
	}
	// Only while a personal turn is actually running: not when it has ended,
	// began otherwise, or is not running.
	turnAtMs, _ := time.Parse(time.RFC3339, "2030-01-01T00:02:00Z")
	for name, tc := range map[string]struct {
		scan    branchScan
		running bool
	}{
		"not running":    {branchScan{turnPerson: true, turnCut: true, turnAt: turnAtMs.UnixMilli()}, false},
		"another origin": {branchScan{turnPerson: false, turnCut: true, turnAt: turnAtMs.UnixMilli()}, true},
		"turn ended":     {branchScan{turnPerson: true, turnCut: false, turnAt: turnAtMs.UnixMilli()}, true},
	} {
		list := []openQuestion{stamp("01")}
		markSnapshotQuestions(tc.scan, list, tc.running)
		if list[0].BeforeTurn {
			t.Fatalf("%s: marked", name)
		}
		list = []openQuestion{stamp("01")}
		markSnapshotQuestions(branchScan{turnPerson: true, turnCut: true, turnAt: turnAtMs.UnixMilli()}, list, true)
		if !list[0].BeforeTurn {
			t.Fatalf("running personal turn: not marked")
		}
	}
}

func TestOpenQuestionsWithAnswersOnTheWayAreMarked(t *testing.T) {
	questions := []openQuestion{
		{questionSummary: questionSummary{EntryKey: "q1"}},
		{questionSummary: questionSummary{EntryKey: "q2"}},
		{questionSummary: questionSummary{EntryKey: "q3"}, questionThread: questionThread{Withdrawn: "no"}},
	}
	markSnapshotQuestionsAnswerPending(questions, map[string]string{"q1": "Tuesday.", "q3": "Later.", "closed": "Again."})
	if !questions[0].AnswerPending || questions[1].AnswerPending || questions[2].AnswerPending {
		t.Fatalf("marked questions: %+v", questions)
	}
	raw, _ := json.Marshal(questions)
	var wire []map[string]any
	if json.Unmarshal(raw, &wire) != nil || wire[0]["answer_pending"] != true || wire[1]["answer_pending"] != nil || wire[2]["answer_pending"] != nil {
		t.Fatalf("wire: %s", raw)
	}
	markSnapshotQuestionsAnswerPending(questions, nil)
	if questions[1].AnswerPending {
		t.Fatal("marked without a pending answer")
	}
	branch := []openQuestion{{questionSummary: questionSummary{EntryKey: "q1"}}}
	budget := 1 << 20
	pending := map[string]string{"q1": "Tuesday."}
	projected := snapshotQuestions(branch, false, &budget, pending)
	markSnapshotQuestionsAnswerPending(projected, pending)
	if branch[0].AnswerPending {
		t.Fatal("snapshot marking changed the cached native question")
	}
}

func TestSnapshotQuestionAnswerPendingNeedsOptIn(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Eka", activityCommand(1))
	h.quiescent(c, id)
	h.appendBranch(c, id,
		map[string]any{"type": "custom", "customType": openQuestionType, "data": map[string]any{
			"schema_version": 1, "action": "open", "entry_key": "q1", "text": "Which day?",
		}},
		map[string]any{"type": "custom", "customType": openQuestionType, "data": map[string]any{
			"schema_version": 1, "action": "open", "entry_key": "q2", "text": "What budget?",
		}},
	)
	questions := func(headers map[string]string) map[string]map[string]any {
		t.Helper()
		agent := h.snapshotAgentWithHeaders(c, id, headers)
		list, _ := agent["open_questions"].([]any)
		out := map[string]map[string]any{}
		for _, raw := range list {
			q, ok := raw.(map[string]any)
			if !ok {
				t.Fatalf("question shape: %v", raw)
			}
			key, _ := q["entry_key"].(string)
			out[key] = q
		}
		if len(out) != 2 {
			t.Fatalf("open questions: %v", agent["open_questions"])
		}
		return out
	}
	opted := map[string]string{questionAnswerPendingHeader: "1"}

	// A clarifying question in the queue is not an answer.
	c.mu.Lock()
	c.sessions[id].queueSteering = []string{clarificationPrompt("q1", "11111111-1111-4111-8111-111111111111", "Which day?", "Do you mean Tuesday?")}
	c.mu.Unlock()
	if got := questions(opted); got["q1"]["answer_pending"] != nil || got["q2"]["answer_pending"] != nil {
		t.Fatalf("clarification marked an answer: %v", got)
	}

	c.mu.Lock()
	c.sessions[id].queueSteering = []string{replyblock.Build("q1", "Which day?", "Tuesday.")}
	c.mu.Unlock()
	for name, headers := range map[string]map[string]string{
		"no opt-in":           nil,
		"before_turn only":    {questionBeforeTurnHeader: "1"},
		"wire additions only": {wireAdditionsHeader: "1", questionBeforeTurnHeader: "1"},
	} {
		if got := questions(headers); got["q1"]["answer_pending"] != nil || got["q2"]["answer_pending"] != nil {
			t.Fatalf("%s received answer_pending: %v", name, got)
		}
	}
	got := questions(opted)
	if got["q1"]["answer_pending"] != true || got["q2"]["answer_pending"] != nil {
		t.Fatalf("opted snapshot question facts: %v", got)
	}
	if got["q1"]["pending_answer"] != "Tuesday." {
		t.Fatalf("answer text missing from the snapshot: %v", got["q1"])
	}

	// Withdrawing the answer from the queue gives the question its row back.
	c.mu.Lock()
	c.sessions[id].queueSteering = nil
	c.mu.Unlock()
	if got := questions(opted); got["q1"]["answer_pending"] != nil || got["q2"]["answer_pending"] != nil {
		t.Fatalf("withdrawn answer stayed pending: %v", got)
	}
}

func TestOpenQuestionAnswersFollowNativeQueueHandoffs(t *testing.T) {
	s := &conversation{}
	a := replyblock.Build("q1", "Delete the backups?", "Keep both.")
	b := replyblock.Build("q2", "Verify the new backup?", "Check it.")
	s.beginQuestionWrite("command1", a)
	s.beginQuestionWrite("command2", b)
	if pending := pendingReplies("", s); pending["q1"] != "Keep both." || pending["q2"] != "Check it." {
		t.Fatalf("distinct writes not fenced: %v", pending)
	}
	s.nativeQuestionWriteSeen(a)
	s.nativeQuestionWriteSeen(b)
	s.queueFollowUp = []string{a, b}
	noteQueueTaken(s, nil, nil)
	s.queueFollowUp = nil
	if restored := noteClear(s, []string{b}, true); len(restored) != 1 || restored[0] != a {
		t.Fatalf("Stop must still give back an unanswered copy: %v", restored)
	}
	if pending := pendingReplies("", s); pending["q1"] != "Keep both." || pending["q2"] != "" {
		t.Fatalf("a clear-returned answer still holds its question, or a taken one lost its hold: %v", pending)
	}
	// Pi can deliver b even though it listed b in the clear response.
	answer := fmt.Sprintf(`{"type":"message","id":"u1","parentId":"q2","message":{"role":"user","content":%q}}`, b)
	noteQueueDelivery(s, "message_start", json.RawMessage(answer))
	noteQueueDelivery(s, "message_start", json.RawMessage(`{"message":{"role":"user","content":"Next topic."}}`))
	if pending := pendingReplies("", s); pending["q2"] != "Check it." {
		t.Fatalf("late delivery lost its fence before history caught up: %v", pending)
	}

	s.queueFollowUp = []string{replyblock.Build("q3", "Archive the report?", "Leave it here.")}
	noteQueueDelivery(s, "agent_settled", nil)
	if pending := pendingReplies("", s); len(pending) != 1 || pending["q3"] != "Leave it here." {
		t.Fatalf("settlement should keep only the answer still on the native queue: %v", pending)
	}
	base := `{"type":"custom","id":"q1","parentId":null,"customType":"oh-open-question","timestamp":"2026-12-17T10:00:00Z","data":{"schema_version":1,"action":"open","text":"Delete the backups?"}}
{"type":"custom","id":"q2","parentId":"q1","customType":"oh-open-question","timestamp":"2026-12-17T10:00:00Z","data":{"schema_version":1,"action":"open","text":"Verify the new backup?"}}
`
	if questions := scanBranch([]byte(base + answer + "\n")).questions; len(questions) != 1 || questions[0].EntryKey != "q1" {
		t.Fatalf("history should close the delivered answer, not the undelivered one: %+v", questions)
	}
}

func TestRestoredAnswerReleasesItsQuestionUntilDelivery(t *testing.T) {
	restored := replyblock.Build("q1", "Delete the backups?", "Keep both.")
	taken := replyblock.Build("q2", "Verify the new backup?", "Check it.")
	s := &conversation{}
	s.beginQuestionWrite("command1", restored)
	s.queueFollowUp = []string{restored}
	s.nativeQuestionWriteSeen(restored)
	// The clear reply can arrive before Pi's removal event.
	noteClear(s, []string{restored}, false)
	noteQueueTaken(s, nil, nil)
	s.queueFollowUp = nil
	if pending := pendingReplies("", s); len(pending) != 0 || len(s.questionHandoffs) != 0 {
		t.Fatalf("stale removal re-held the restored answer: %v %v", pending, s.questionHandoffs)
	}
	// A copy Pi took for delivery and its clear did not list is still out:
	// it may yet deliver, so it keeps holding its question.
	s.beginQuestionWrite("command2", taken)
	s.queueFollowUp = []string{taken}
	s.nativeQuestionWriteSeen(taken)
	noteQueueTaken(s, nil, nil)
	s.queueFollowUp = nil
	if pending := pendingReplies("", s); len(pending) != 1 || pending["q2"] != "Check it." {
		t.Fatalf("taken answer lost its hold: %v", pending)
	}
	if got := noteClear(s, nil, true); len(got) != 1 || got[0] != taken {
		t.Fatalf("Stop did not return the taken answer: %v", got)
	}
	if pending := pendingReplies("", s); pending["q2"] != "Check it." {
		t.Fatalf("Stop's taken copy lost its hold: %v", pending)
	}
	// Pi delivers it anyway: the question stays held until history catches up.
	delivery := fmt.Sprintf(`{"type":"message","id":"u2","parentId":"q2","message":{"role":"user","content":%q}}`, taken)
	noteQueueDelivery(s, "message_start", json.RawMessage(delivery))
	if pending := pendingReplies("", s); pending["q2"] != "Check it." {
		t.Fatalf("delivery did not hold q2: %v", pending)
	}
	// A delivery of the restored copy also holds q1 again.
	again := fmt.Sprintf(`{"type":"message","id":"u3","parentId":"q1","message":{"role":"user","content":%q}}`, restored)
	noteQueueDelivery(s, "message_start", json.RawMessage(again))
	if pending := pendingReplies("", s); pending["q1"] != "Keep both." || pending["q2"] != "Check it." {
		t.Fatalf("late delivery lost a question's hold: %v", pending)
	}
}

func TestRestoredAnswerWaitsForPiAcrossATurnBoundary(t *testing.T) {
	restored := replyblock.Build("q1", "Delete the backups?", "Keep both.")
	user := func(text string) json.RawMessage {
		raw, _ := json.Marshal(map[string]any{"type": "message_start", "message": map[string]any{"role": "user", "content": []map[string]string{{"type": "text", "text": text}}}})
		return raw
	}
	assistant := json.RawMessage(`{"type":"message_start","message":{"role":"assistant"}}`)
	// A clear that lands after turn_end may name a copy Pi already drained
	// into its next turn: the hold stays until that turn shows what happened.
	s := &conversation{turnEnded: true}
	s.beginQuestionWrite("command1", restored)
	s.queueFollowUp = []string{restored}
	s.nativeQuestionWriteSeen(restored)
	noteQueueTaken(s, nil, nil)
	s.queueFollowUp = nil
	noteClear(s, []string{restored}, false)
	if pending := pendingReplies("", s); pending["q1"] != "Keep both." {
		t.Fatalf("turn-boundary clear released the answer early: %v", pending)
	}
	// A new assistant message without delivering the answer proves the clear
	// took it back: the question opens again.
	s.turnEnded = false
	s.releaseDeferredQuestionHandoffs()
	if pending := pendingReplies("", s); len(pending) != 0 {
		t.Fatalf("assistant start did not release the restored answer: %v", pending)
	}
	// If the old copy is delivered, it keeps holding its question.
	s = &conversation{turnEnded: true}
	s.beginQuestionWrite("command1", restored)
	s.queueFollowUp = []string{restored}
	s.nativeQuestionWriteSeen(restored)
	noteQueueTaken(s, nil, nil)
	s.queueFollowUp = nil
	noteClear(s, []string{restored}, false)
	noteQueueDelivery(s, "message_start", user(restored))
	if len(s.deferredQuestionHandoffs) != 0 {
		t.Fatalf("delivered text stayed deferred: %v", s.deferredQuestionHandoffs)
	}
	noteQueueDelivery(s, "message_start", assistant)
	if pending := pendingReplies("", s); pending["q1"] != "Keep both." {
		t.Fatalf("delivered copy lost its hold: %v", pending)
	}
}

func TestOpenQuestionReplyTargetWorksOnlyWhileOpen(t *testing.T) {
	home := t.TempDir()
	const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	path := replySession(t, home, id)
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}}
	appendLine := func(line string) {
		t.Helper()
		f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0600)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = f.WriteString(line + "\n"); err != nil {
			f.Close()
			t.Fatal(err)
		}
		if err := f.Close(); err != nil {
			t.Fatal(err)
		}
	}
	appendLine(`{"type":"custom","id":"q1","parentId":"u2","customType":"oh-open-question","timestamp":"2026-12-17T10:00:00Z","data":{"schema_version":1,"action":"open","text":"Which day?"}}`)
	if text, ok := c.replyBody(id, "q1", ""); !ok || text != "Which day?" {
		t.Fatalf("open question cannot be quoted: %q, %t", text, ok)
	}
	appendLine(fmt.Sprintf(`{"type":"message","id":"u3","parentId":"q1","message":{"role":"user","content":%q}}`, replyblock.Build("q1", "Which day?", "Tuesday.")))
	if text, ok := c.replyBody(id, "q1", ""); ok || text != "" {
		t.Fatalf("answered question can still be quoted: %q, %t", text, ok)
	}
}

func TestOpenQuestionsDoNotConcealInterruptedSchedule(t *testing.T) {
	home := t.TempDir()
	const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	dir := filepath.Join(home, historyRoot, "--work--")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	base := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n", id, home) +
		`{"type":"message","id":"u1","parentId":null,"message":{"role":"user","content":"Compare meeting rooms."}}` + "\n" +
		`{"type":"message","id":"a1","parentId":"u1","message":{"role":"assistant","stopReason":"toolUse","content":[]}}` + "\n" +
		`{"type":"custom","id":"q1","parentId":"a1","customType":"oh-open-question","timestamp":"2026-12-17T10:00:00Z","data":{"schema_version":1,"action":"open","text":"Which day?"}}` + "\n"
	finish := `{"type":"message","id":"a2","parentId":"q1","message":{"role":"assistant","stopReason":"stop","content":"The shortlist is ready."}}` + "\n"
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}}
	now := time.Date(2026, 12, 17, 10, 4, 0, 0, time.UTC)
	for _, tc := range []struct{ tail, state, reason string }{
		{"", "failed", "interrupted"},
		{finish, "asks", ""},
	} {
		if err := os.WriteFile(filepath.Join(dir, "session.jsonl"), []byte(base+tc.tail), 0600); err != nil {
			t.Fatal(err)
		}
		outcome := c.runOutcome("pi:"+id, now.Add(-4*time.Minute), now)
		if outcome.state != tc.state || outcome.reason != tc.reason {
			t.Fatalf("outcome = %+v; want %s/%s", outcome, tc.state, tc.reason)
		}
	}
}

func TestSnapshotQuestionBeforeTurnNeedsOptIn(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Eka", activityCommand(1))
	h.quiescent(c, id)
	if questions, ok := h.snapshotAgentWithHeaders(c, id, nil)["open_questions"].([]any); !ok || len(questions) != 0 {
		t.Fatalf("complete scan without questions must publish an empty list, got %#v", questions)
	}

	// Append an older question, then the person's next message and the open
	// turn it began.
	sessions, err := nativeSessions(c.nativeCfg())
	if err != nil {
		t.Fatal(err)
	}
	var path string
	for _, n := range sessions {
		if n.id == id {
			path = n.path
		}
	}
	if path == "" {
		t.Fatal("native history not found")
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	lines := strings.Split(strings.TrimSpace(string(raw)), "\n")
	var last struct {
		ID string `json:"id"`
	}
	if json.Unmarshal([]byte(lines[len(lines)-1]), &last) != nil {
		t.Fatal("last native entry has no id")
	}
	now := time.Now().UTC()
	stamp := func(d time.Duration) string { return now.Add(d).Format(time.RFC3339Nano) }
	q := `{"type":"custom","id":"abq","parentId":` + fmt.Sprintf("%q", last.ID) + `,"customType":"` + openQuestionType + `","timestamp":"` + stamp(0) + `","data":{"schema_version":1,"action":"open","text":"Which day?"}}`
	u := `{"type":"message","id":"abu","parentId":"abq","timestamp":"` + stamp(time.Second) + `","message":{"role":"user","content":"Jatka."}}`
	a := `{"type":"message","id":"aba","parentId":"abu","timestamp":"` + stamp(2*time.Second) + `","message":{"role":"assistant","stopReason":"toolUse","content":[]}}`
	f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0600)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.WriteString(q + "\n" + u + "\n" + a + "\n"); err != nil {
		f.Close()
		t.Fatal(err)
	}
	if err := f.Close(); err != nil {
		t.Fatal(err)
	}
	h.setFile("prompt-hold", "1")
	defer h.setFile("prompt-hold", "")
	if w := h.send(c, id, "Työ kesken", activityCommand(2)); w.Code != 200 {
		t.Fatalf("send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("turn running", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		return c.sessions[id] != nil && c.sessions[id].runActive
	})

	plain := h.snapshotAgentWithHeaders(c, id, nil)
	questions, _ := plain["open_questions"].([]any)
	if len(questions) == 0 {
		t.Fatalf("snapshot lacks the open question: %v", plain)
	}
	if _, ok := questions[0].(map[string]any)["before_turn"]; ok {
		t.Fatalf("legacy snapshot got before_turn: %v", questions[0])
	}
	opted := h.snapshotAgentWithHeaders(c, id, map[string]string{questionBeforeTurnHeader: "1"})
	questions, _ = opted["open_questions"].([]any)
	if len(questions) == 0 || questions[0].(map[string]any)["before_turn"] != true {
		t.Fatalf("opted snapshot lacks before_turn: %v", opted["open_questions"])
	}
}

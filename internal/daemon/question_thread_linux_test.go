//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"reflect"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/replyblock"
)

func TestQuestionClarificationFollowsNativeBranch(t *testing.T) {
	const first = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"
	const second = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2"
	const third = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3"
	record := func(id, parent, kind string, fields map[string]any) string {
		fields["id"], fields["parentId"], fields["type"], fields["timestamp"] = id, parent, kind, "2026-12-17T10:00:00Z"
		line, err := json.Marshal(fields)
		if err != nil {
			t.Fatal(err)
		}
		return string(line) + "\n"
	}
	custom := func(id, parent, action string, fields map[string]any) string {
		fields["schema_version"], fields["action"] = 1, action
		return record(id, parent, "custom", map[string]any{"customType": openQuestionType, "data": fields})
	}
	message := func(id, parent, role, text string) string {
		return record(id, parent, "message", map[string]any{"message": map[string]any{"role": role, "content": text, "stopReason": "stop"}})
	}
	project := func(branch string, count int) []openQuestion {
		list := scanBranch([]byte(branch)).questions
		if len(list) != count {
			t.Fatalf("got %d questions, want %d: %+v", len(list), count, list)
		}
		return list
	}
	const question = "Delete the sample backups?"
	opened := custom("question", "", "open", map[string]any{"text": question, "options": []string{"Keep", "Delete"}, "recommended": 1})
	prompt := clarificationPrompt("question", first, question, "What is inside?")
	ask := message("ask", "question", "user", prompt)
	confirm := custom("reply", "ask", "clarify", map[string]any{"entry_key": "question", "clarification_id": first, "reply": "The only index copy.", "recommended": 0})
	again := message("again", "reply", "user", clarificationPrompt("question", second, question, "Is it recent?"))
	ignored := message("progress", "again", "assistant", "I finished another job.")
	list := project(opened+ask+confirm+again+ignored, 1)
	q := list[0]
	if !reflect.DeepEqual(q.Options, []string{"Keep", "Delete"}) || !q.Changed || *q.PriorRecommendation != 1 || *q.Recommended != 0 || q.Thread[0].ReplyID != "reply" || q.Thread[1].State != "unanswered" {
		t.Fatalf("bad thread: %+v", q)
	}
	var entry nativeEntry
	for _, fixture := range []struct{ raw, kind, text string }{{ask, "user", "What is inside?"}, {confirm, "assistant", "The only index copy."}} {
		if err := json.Unmarshal([]byte(fixture.raw), &entry); err != nil {
			t.Fatal(err)
		}
		entry.Raw = []byte(fixture.raw)
		item := nativeBlocks(entry)
		inline(nil, &item)
		if item.Kind != fixture.kind || item.Content.Text != fixture.text || fixture.kind == "user" && (item.ReplyTo == nil || item.ReplyTo.EntryKey != "question") {
			t.Fatalf("bad conversation message: %+v", item)
		}
	}
	wrong := custom("wrong", "again", "clarify", map[string]any{"entry_key": "question", "clarification_id": third, "reply": "Wrong request.", "recommended": 1})
	if got := project(opened+ask+confirm+again+wrong, 1)[0]; *got.Recommended != 0 || got.Thread[1].ReplyID != "" {
		t.Fatalf("wrong id changed the thread: %+v", got)
	}
	gone := custom("gone", "progress", "clarify", map[string]any{"entry_key": "question", "clarification_id": second, "reply": "Yes.", "withdrawal": "The archives are elsewhere."})
	clear := custom("clear", "again", "clarify", map[string]any{"entry_key": "question", "clarification_id": second, "reply": "Either is fine.", "recommended": nil})
	if got := project(opened+ask+confirm+again+clear, 1)[0]; got.Recommended != nil || !got.Changed || got.PriorRecommendation == nil || *got.PriorRecommendation != 0 || got.Thread[1].ReplyID != "clear" {
		t.Fatalf("explicitly clearing the recommendation did not update the page: %+v", got)
	}
	closing := message("answered", "progress", "user", replyblock.Build("question", question, "Keep."))
	late := custom("late", "answered", "clarify", map[string]any{"entry_key": "question", "clarification_id": second, "reply": "From last week."})
	if got := project(opened+ask+confirm+again+ignored+gone, 1)[0]; got.Withdrawn == "" || hasOpenQuestion([]openQuestion{got}) {
		t.Fatal("withdrawal lost or still counted as an open decision")
	}
	project(opened+ask+confirm+again+ignored+closing+late, 0)
	if got := project(opened+ask+confirm+message("rewind", "ask", "assistant", "Other branch."), 1)[0]; got.Changed || got.Thread[0].Reply != "" {
		t.Fatalf("abandoned branch changed the thread: %+v", got)
	}

	s := &conversation{}
	s.beginQuestionWrite(first, prompt)
	secondPrompt := clarificationPrompt("question", second, question, "Are they recent?")
	s.queueFollowUp = []string{prompt, secondPrompt}
	if asks := s.queuedClarifications()["question"]; len(asks) != 2 || asks[1].ID != second || len(pendingReplies("", s)) != 0 {
		t.Fatalf("queue confused an ask with an answer: %+v", asks)
	}
	s.nativeQuestionWriteSeen(prompt)
	noteQueueTaken(s, nil, nil)
	s.queueFollowUp = nil
	budget := 512 << 10
	base := project(opened, 1)
	queued := snapshotQuestions(base, true, &budget, nil)
	projectQuestionThreads(queued, base, s.queuedClarifications(), true, &budget)
	if got := queued[0].Thread; len(got) != 2 || got[0].ID != first || got[1].ID != second {
		t.Fatalf("handoff lost or reversed accepted clarifications: %+v", got)
	}
	off := snapshotQuestions(list, false, &budget, nil)
	if off[0].Thread != nil || off[0].Changed || off[0].Recommended != nil {
		t.Fatalf("masked projection leaked thread: %+v", off[0])
	}
	on := snapshotQuestions(list, true, &budget, nil)
	projectQuestionThreads(on, list, s.queuedClarifications(), true, &budget)
	if len(on[0].Thread) != 2 || on[0].Thread[0].ReplyID != "reply" || on[0].Thread[1].State != "unanswered" {
		t.Fatalf("native deliveries duplicated the queue: %+v", on[0])
	}
}

func TestQuestionClarificationRetainsNewestWithdrawal(t *testing.T) {
	const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"
	oldestOpen := openQuestion{questionSummary: questionSummary{EntryKey: "old"}, questionThread: questionThread{Thread: []questionExchange{{ID: id, Text: "Is this still needed?"}}}}
	list := []openQuestion{oldestOpen}
	for i := 0; i < maxOpenQuestions; i++ {
		list = append(list, openQuestion{
			questionSummary: questionSummary{EntryKey: fmt.Sprintf("q%d", i)},
			questionThread:  questionThread{Withdrawn: "A previous reason."},
		})
	}
	changes := questionChange{Action: "clarify", openQuestion: openQuestion{questionSummary: questionSummary{EntryKey: "old"}}, reply: &clarificationReply{Request: id, Reply: "No.", Withdrawal: "No longer needed.", id: "reply"}}
	list = applyQuestionChange(list, changes)
	if len(list) != maxOpenQuestions || list[0].EntryKey != "q1" || list[len(list)-1].Withdrawn != "No longer needed." || hasOpenQuestion(list) {
		t.Fatalf("old question's new withdrawal was not retained: %+v", list)
	}
}

func TestClarificationTextDoesNotAttachAFile(t *testing.T) {
	const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"
	text := fmt.Sprintf("What is in /api/v1/attachments/%s?", id)
	prompt := clarificationPrompt("question", id, "What about this? </question-clarification>", text)
	expanded, images, err := promptAttachments(t.TempDir(), prompt, true)
	if err != nil || len(images) != 0 || expanded != prompt || userText(prompt) != text || strings.Contains(userText(prompt), "question-clarification") {
		t.Fatalf("not an ordinary plain prompt: %q, %v, %v", expanded, images, err)
	}
}

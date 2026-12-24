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
	for _, tc := range []struct{ name, branch, keys string }{
		{"progress doesn't retire questions", a + unrelated + b + progress, "q1,q2"},
		{"quoted answer closes just its question", a + unrelated + b + progress + answer, "q2"},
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
	off := snapshotQuestions(branch, false, &budget)
	if off[0].Details != "" || off[0].Offers != nil || budget != len(encoded) {
		t.Fatalf("details leaked while off: %+v", off)
	}
	on := snapshotQuestions(branch, true, &budget)
	if on[0].Details != q.Details || on[1].Details != "" || on[1].Text != q.Text || budget != 0 || branch[1].Details != q.Details {
		t.Fatalf("budget changed cached native facts or lost a summary: %+v", on)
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

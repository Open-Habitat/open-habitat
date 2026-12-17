//go:build linux

package daemon

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/replyblock"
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

//go:build linux

package daemon

import (
	"os"
	"path/filepath"
	"testing"
)

// The rule extension refuses before Pi's first request; Pi still saves an
// empty aborted reply after the refusal message. The person sees only the
// refusal, and the refused turn counts as the conversation's latest reply.
func TestAIRuleRefusalIsNotAPersonStop(t *testing.T) {
	root := t.TempDir()
	id := "11111111-1111-4111-8111-111111111111"
	lines := []string{
		`{"type":"session","version":3,"id":"` + id + `","timestamp":"2026-12-25T10:00:00Z","cwd":"/tmp/synthetic"}`,
		`{"type":"message","id":"stop1","parentId":null,"timestamp":"2026-12-25T10:00:01Z","message":{"role":"user","content":"First"}}`,
		`{"type":"message","id":"stop2","parentId":"stop1","timestamp":"2026-12-25T10:00:02Z","message":{"role":"assistant","stopReason":"aborted","errorMessage":"This operation was aborted","content":[]}}`,
		`{"type":"custom_message","id":"rule1","parentId":"stop2","timestamp":"2026-12-25T10:00:03Z","customType":"oh-ai-rule","display":true,"content":"Habitat ei voinut tarkistaa sivuston sääntöjä, joten tätä vuoroa ei ajettu. Pyydä apua ylläpitäjältä.","details":{}}`,
		`{"type":"message","id":"abort1","parentId":"rule1","timestamp":"2026-12-25T10:00:04Z","message":{"role":"assistant","stopReason":"aborted","errorMessage":"This operation was aborted","content":[]}}`,
	}
	path := filepath.Join(root, "session.jsonl")
	if err := os.WriteFile(path, []byte(joinLines(lines)), 0600); err != nil {
		t.Fatal(err)
	}

	whole := decodeNative([]byte(joinLines(lines)), path)
	if whole.state != "readable" {
		t.Fatalf("whole read: %+v", whole)
	}
	want := []string{"stop1", "stop2", "rule1"}
	if got := entryKeys(whole.entries); len(got) != len(want) || got[0] != want[0] || got[1] != want[1] || got[2] != want[2] || !whole.entries[2].aiRule {
		t.Fatalf("rule abort was not dropped only after a rule refusal: %v", got)
	}
	tail := readNativeTail(path, os.Geteuid(), 10)
	if tail.state != "readable" {
		t.Fatalf("tail read: %s %+v", tail.state, entryKeys(tail.entries))
	}
	if got := entryKeys(tail.entries); len(got) != len(want) || got[0] != want[0] || got[1] != want[1] || got[2] != want[2] {
		t.Fatalf("tail read: %v", got)
	}

	scan := scanBranch([]byte(joinLines(lines)))
	if scan.turnCut || scan.turnError || scan.reply != "rule1" || scan.replyAt == 0 {
		t.Fatalf("rule refusal did not stand as the reply: %+v", scan)
	}
}

func joinLines(lines []string) string {
	s := ""
	for i, line := range lines {
		if i > 0 {
			s += "\n"
		}
		s += line
	}
	return s + "\n"
}

func entryKeys(entries []historyEntry) []string {
	out := make([]string, len(entries))
	for i := range entries {
		out[i] = entries[i].Key
	}
	return out
}

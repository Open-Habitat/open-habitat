//go:build linux

package daemon

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

// The rule extension refuses before Pi's first request; Pi still saves an
// empty aborted reply after the refusal message (possibly after another
// extension's message). The person sees only the refusal, the refused turn
// counts as the conversation's latest reply, and a scheduled run is not done.
func TestAIRuleRefusalIsNotAPersonStop(t *testing.T) {
	home := t.TempDir()
	id := "11111111-1111-4111-8111-111111111111"
	dir := filepath.Join(home, ".pi", "agent", "sessions", "synthetic")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	lines := []string{
		`{"type":"session","version":3,"id":"` + id + `","timestamp":"2026-12-25T10:00:00Z","cwd":"/tmp/synthetic"}`,
		`{"type":"message","id":"stop1","parentId":null,"timestamp":"2026-12-25T10:00:01Z","message":{"role":"user","content":"First"}}`,
		`{"type":"message","id":"stop2","parentId":"stop1","timestamp":"2026-12-25T10:00:02Z","message":{"role":"assistant","stopReason":"aborted","errorMessage":"This operation was aborted","content":[]}}`,
		`{"type":"custom_message","id":"rule1","parentId":"stop2","timestamp":"2026-12-25T10:00:03Z","customType":"oh-ai-rule","display":true,"content":"Habitat ei voinut tarkistaa sivuston sääntöjä, joten tätä vuoroa ei ajettu. Pyydä apua ylläpitäjältä.","details":{}}`,
		`{"type":"custom_message","id":"other1","parentId":"rule1","timestamp":"2026-12-25T10:00:04Z","customType":"other-extension","display":true,"content":"Another note","details":{}}`,
		`{"type":"message","id":"abort1","parentId":"other1","timestamp":"2026-12-25T10:00:05Z","message":{"role":"assistant","stopReason":"aborted","errorMessage":"This operation was aborted","content":[]}}`,
	}
	text := strings.Join(lines, "\n") + "\n"
	path := filepath.Join(dir, id+".jsonl")
	if err := os.WriteFile(path, []byte(text), 0600); err != nil {
		t.Fatal(err)
	}

	whole := decodeNative([]byte(text), path)
	if whole.state != "readable" {
		t.Fatalf("whole read: %+v", whole)
	}
	want := []string{"stop1", "stop2", "rule1", "other1"}
	if got := entryKeys(whole.entries); strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("whole read: %v, want %v", got, want)
	}
	if !whole.entries[2].aiRule || whole.entries[1].aiRuleAbort == false {
		t.Fatalf("projection marks: %+v", whole.entries)
	}

	// A tail whose oldest entry would be the abort still reads the refusal.
	tail := readNativeTail(path, os.Geteuid(), 2)
	if tail.state != "readable" {
		t.Fatalf("tail read: %s", tail.state)
	}
	if got := entryKeys(tail.entries); strings.Join(got, ",") != "rule1,other1" {
		t.Fatalf("tail read: %v", got)
	}

	// Forward pages across and after the refusal never show the abort and
	// still know that a newer entry follows.
	forward, found := readNativeForward(path, os.Geteuid(), "rule1", 1)
	if !found || len(forward.entries) != 1 || forward.entries[0].Key != "other1" {
		t.Fatalf("forward after refusal: %v", entryKeys(forward.entries))
	}
	for i := range forward.entries {
		if forward.entries[i].Key == "abort1" {
			t.Fatalf("forward page showed the rule abort: %v", entryKeys(forward.entries))
		}
	}
	fromStart, found := readNativeForward(path, os.Geteuid(), "", 3)
	if !found {
		t.Fatal("forward from start not found")
	}
	for i := range fromStart.entries {
		if fromStart.entries[i].Key == "abort1" {
			t.Fatalf("forward from start showed the rule abort: %v", entryKeys(fromStart.entries))
		}
	}

	scan := scanBranch([]byte(text))
	if scan.turnCut || scan.turnError || scan.reply != "rule1" || scan.replyAt == 0 || !scan.replyRefused {
		t.Fatalf("rule refusal did not stand as the reply: %+v", scan)
	}
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{}}
	outcome := c.runOutcome("pi:"+id, time.Now().Add(-time.Minute), time.Now())
	if outcome.state != "failed" || outcome.reason != "interrupted" || outcome.ended == "" {
		t.Fatalf("refused scheduled run outcome: %+v", outcome)
	}
}

func TestAIRuleAbortFilterAcrossPagesAndStops(t *testing.T) {
	home := t.TempDir()
	id := "22222222-2222-4222-8222-222222222222"
	dir := filepath.Join(home, ".pi", "agent", "sessions", "synthetic")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	lines := []string{
		`{"type":"session","version":3,"id":"` + id + `","timestamp":"2026-12-25T10:00:00Z","cwd":"/tmp/synthetic"}`,
		`{"type":"custom_message","id":"rule1","parentId":null,"timestamp":"2026-12-25T10:00:01Z","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{}}`,
		`{"type":"custom_message","id":"other1","parentId":"rule1","timestamp":"2026-12-25T10:00:02Z","customType":"other-extension","display":true,"content":"Another note","details":{}}`,
		`{"type":"message","id":"abort1","parentId":"other1","timestamp":"2026-12-25T10:00:03Z","message":{"role":"assistant","stopReason":"aborted","errorMessage":"This operation was aborted","content":[]}}`,
		`{"type":"custom_message","id":"wake2","parentId":"abort1","timestamp":"2026-12-25T10:00:04Z","customType":"oh-resume-catch-up","display":true,"content":"A catch-up","details":{}}`,
		`{"type":"message","id":"stop3","parentId":"wake2","timestamp":"2026-12-25T10:00:05Z","message":{"role":"assistant","stopReason":"aborted","errorMessage":"This operation was aborted","content":[]}}`,
	}
	text := strings.Join(lines, "\n") + "\n"
	path := filepath.Join(dir, id+".jsonl")
	if err := os.WriteFile(path, []byte(text), 0600); err != nil {
		t.Fatal(err)
	}
	want := "other1,wake2,stop3"
	for _, limit := range []int{3, 4} {
		tail := readNativeTail(path, os.Geteuid(), limit)
		if tail.state != "readable" {
			t.Fatalf("tail %d: %s", limit, tail.state)
		}
		got := strings.Join(entryKeys(tail.entries), ",")
		if got != want && !strings.HasSuffix(got, ","+want) {
			t.Fatalf("tail %d: %s, want suffix %s", limit, got, want)
		}
		for _, key := range entryKeys(tail.entries) {
			if key == "abort1" {
				t.Fatalf("tail %d leaked the rule abort: %v", limit, entryKeys(tail.entries))
			}
		}
	}
	forward, found := readNativeForward(path, os.Geteuid(), "other1", 2)
	if !found {
		t.Fatal("forward after other1 not found")
	}
	for _, key := range entryKeys(forward.entries) {
		if key == "abort1" {
			t.Fatalf("forward leaked the rule abort: %v", entryKeys(forward.entries))
		}
	}
	// Two settlements on one handle: the dropped abort key is marked so the
	// next publication does not show it alone.
	published := map[string]bool{}
	retain := func(id string, project func() historyEntry) (historyEntry, bool) {
		if published[id] {
			return historyEntry{}, false
		}
		e := project()
		return e, e.Kind != ""
	}
	first := readNativeRetaining(path, os.Geteuid(), retain)
	if len(first.ruleAborts) != 1 || first.ruleAborts[0] != "abort1" {
		t.Fatalf("first settlement dropped %v", first.ruleAborts)
	}
	for _, e := range first.entries {
		published[e.Key] = true
	}
	for _, key := range first.ruleAborts {
		published[key] = true
	}
	second := readNativeRetaining(path, os.Geteuid(), retain)
	for _, key := range entryKeys(second.entries) {
		if key == "abort1" {
			t.Fatalf("second settlement republished the rule abort: %v", entryKeys(second.entries))
		}
	}
	content := readNativeWindowFor(path, os.Geteuid(), "", 1, "stop3")
	if content.state != "readable" || len(content.entries) != 1 || content.entries[0].Key != "stop3" {
		t.Fatalf("content read of a stopped reply: %s %v", content.state, entryKeys(content.entries))
	}
}

func TestThinkingOnlyRepliesStayOutOfTheFallbackGate(t *testing.T) {
	lines := []string{
		`{"type":"session","version":3,"id":"33333333-3333-4333-8333-333333333333","timestamp":"2026-12-25T10:00:00Z","cwd":"/tmp/synthetic"}`,
		`{"type":"message","id":"u1","parentId":null,"timestamp":"2026-12-25T10:00:01Z","message":{"role":"user","content":"Do the work"}}`,
		`{"type":"message","id":"e1","parentId":"u1","timestamp":"2026-12-25T10:00:02Z","message":{"role":"assistant","stopReason":"error","errorMessage":"overloaded","content":[{"type":"thinking","thinking":"still thinking"}]}}`,
		`{"type":"custom_message","id":"rule1","parentId":"e1","timestamp":"2026-12-25T10:00:03Z","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{}}`,
		`{"type":"message","id":"abort1","parentId":"rule1","timestamp":"2026-12-25T10:00:04Z","message":{"role":"assistant","stopReason":"aborted","errorMessage":"This operation was aborted","content":[{"type":"thinking","thinking":"partial"}]}}`,
	}
	text := strings.Join(lines, "\n") + "\n"
	scan := scanBranch([]byte(text))
	if scan.producedOutput {
		t.Fatal("a thinking-only failed reply counted as produced output and would block fallback")
	}
	whole := decodeNative([]byte(text), "/tmp/synthetic.jsonl")
	for _, e := range whole.entries {
		if e.Key == "abort1" {
			if e.aiRuleAbort {
				t.Fatal("a thinking-only stopped reply was marked as an empty rule abort")
			}
			return
		}
	}
	t.Fatal("the thinking-only stopped reply was dropped")
}

func entryKeys(entries []historyEntry) []string {
	out := make([]string, len(entries))
	for i := range entries {
		out[i] = entries[i].Key
	}
	return out
}

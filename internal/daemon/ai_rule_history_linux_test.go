//go:build linux

package daemon

import (
	"encoding/json"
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

// The browser words the refusal from the extension's typed details in the
// page's language. Only the rule extension's own message carries that fact: a
// person's identical text or another extension's message never becomes one.
func TestAIRuleRefusalCarriesTypedCauseToBrowser(t *testing.T) {
	cases := []struct {
		name string
		raw  string
		want *aiRuleFact
	}{
		{"provider",
			`{"type":"custom_message","id":"r1","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{"provider":"claude-bridge","model":"claude-example","reason":"provider","alternative":"openai-codex/gpt-example"}}`,
			&aiRuleFact{Provider: "claude-bridge", Model: "claude-example", Reason: "provider", Alternative: "openai-codex/gpt-example"}},
		{"own key",
			`{"type":"custom_message","id":"r2","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{"provider":"openai-codex","model":"gpt-example","reason":"own_key"}}`,
			&aiRuleFact{Provider: "openai-codex", Model: "gpt-example", Reason: "own_key"}},
		{"unavailable",
			`{"type":"custom_message","id":"r3","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{"provider":"openai-codex","reason":"unavailable"}}`,
			&aiRuleFact{Provider: "openai-codex", Reason: "unavailable"}},
		{"shared custom message",
			`{"type":"message","id":"r4","message":{"role":"custom","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{"provider":"anthropic","model":"claude-example","reason":"provider","shared":true}}}`,
			&aiRuleFact{Provider: "anthropic", Model: "claude-example", Reason: "provider", Shared: true}},
		{"openrouter alias model",
			`{"type":"custom_message","id":"r9","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{"provider":"openrouter","model":"~anthropic/claude-sonnet-latest","reason":"provider"}}`,
			&aiRuleFact{Provider: "openrouter", Model: "~anthropic/claude-sonnet-latest", Reason: "provider"}},
		{"cloudflare model",
			`{"type":"custom_message","id":"r10","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{"provider":"cloudflare-workers-ai","model":"@cf/openai/gpt-oss-120b","reason":"provider"}}`,
			&aiRuleFact{Provider: "cloudflare-workers-ai", Model: "@cf/openai/gpt-oss-120b", Reason: "provider"}},
		{"custom provider name",
			`{"type":"custom_message","id":"r11","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{"provider":"lm_studio","model":"local-model","reason":"unavailable"}}`,
			&aiRuleFact{Provider: "lm_studio", Model: "local-model", Reason: "unavailable"}},
		{"unrecognised names keep the cause",
			`{"type":"custom_message","id":"r12","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{"provider":"bad provider","model":"bad model","reason":"unavailable"}}`,
			&aiRuleFact{Reason: "unavailable"}},
		{"invalid alternative leaves the stored sentence",
			`{"type":"custom_message","id":"r13","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{"provider":"openai-codex","model":"gpt-example","reason":"provider","alternative":"bad alternative"}}`,
			nil},
		{"missing details leave the stored sentence",
			`{"type":"custom_message","id":"r5","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{}}`,
			nil},
		{"malformed cause leaves the stored sentence",
			`{"type":"custom_message","id":"r6","customType":"oh-ai-rule","display":true,"content":"Paused.","details":{"provider":"openai-codex","model":"gpt-example","reason":"future"}}`,
			nil},
		{"another extension never carries it",
			`{"type":"custom_message","id":"r7","customType":"other-extension","display":true,"content":"A site rule has paused openai-codex/gpt-example.","details":{"provider":"openai-codex","model":"gpt-example","reason":"provider"}}`,
			nil},
		{"a person's text never carries it",
			`{"type":"message","id":"r8","message":{"role":"user","content":"A site rule has paused openai-codex/gpt-example."}}`,
			nil},
	}
	for _, c := range cases {
		var e nativeEntry
		if err := json.Unmarshal([]byte(c.raw), &e); err != nil {
			t.Fatalf("%s: %v", c.name, err)
		}
		e.Raw = json.RawMessage(c.raw)
		out := nativeBlocks(e)
		if c.want == nil {
			if out.AIRule != nil {
				t.Fatalf("%s: unexpected rule fact %+v", c.name, out.AIRule)
			}
			wire, _ := json.Marshal(nativeEntryPayload(out))
			if strings.Contains(string(wire), `"ai_rule"`) {
				t.Fatalf("%s: wire carries a rule fact: %s", c.name, wire)
			}
			continue
		}
		if out.AIRule == nil || *out.AIRule != *c.want {
			t.Fatalf("%s: rule fact %+v, want %+v", c.name, out.AIRule, c.want)
		}
		wire, _ := json.Marshal(nativeEntryPayload(out))
		if !strings.Contains(string(wire), `"ai_rule":{`) || !strings.Contains(string(wire), `"reason":"`+c.want.Reason+`"`) {
			t.Fatalf("%s: wire lacks the typed rule fact: %s", c.name, wire)
		}
		if c.want.Provider != "" && !strings.Contains(string(wire), `"provider":"`+c.want.Provider+`"`) {
			t.Fatalf("%s: wire lacks the provider: %s", c.name, wire)
		}
		if c.want.Provider == "" && strings.Contains(string(wire), `"provider":`) {
			t.Fatalf("%s: wire kept an unrecognised provider: %s", c.name, wire)
		}
	}
}

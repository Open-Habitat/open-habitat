//go:build linux

package daemon

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestNativeProviderLimit(t *testing.T) {
	for _, tc := range []struct {
		name, fields string
		want         *providerLimit
	}{
		{"bridge thinking", `"provider":"claude-bridge","stopReason":"stop","content":[{"type":"thinking","thinking":"You've hit your limit · resets 4pm (America/Los_Angeles)"}]`, &providerLimit{Provider: "claude-bridge", ResetClock: "4pm (America/Los_Angeles)"}},
		{"bridge terminal error", `"provider":"claude-bridge","stopReason":"error","errorMessage":"Claude quota exceeded — rate limit (five_hour) — resets 4:00:00 PM: synthetic-secret"`, &providerLimit{Provider: "claude-bridge", ResetClock: "4:00:00 PM"}},
		{"synthetic text adds reset missing from error", `"provider":"claude-bridge","stopReason":"error","errorMessage":"rate_limit_error synthetic-secret","content":[{"type":"text","text":"You're out of extra usage · resets 6:30pm"}]`, &providerLimit{Provider: "claude-bridge", ResetClock: "6:30pm"}},
		{"codex relative reset", `"provider":"openai-codex","stopReason":"error","errorMessage":"You have hit your ChatGPT usage limit (plus plan). Try again in ~403 min.","content":[]`, &providerLimit{Provider: "openai-codex", ResetsAt: "2026-09-22T20:43:00Z"}},
		{"codex structured reset", `"provider":"openai-codex","stopReason":"error","errorMessage":"429 {\"error\":{\"type\":\"usage_limit_reached\",\"resets_at\":1790096400,\"detail\":\"synthetic-secret\"}}"`, &providerLimit{Provider: "openai-codex", ResetsAt: "2026-09-22T17:00:00Z"}},
		{"google plan reset", `"provider":"google-ai-ultra","stopReason":"error","errorMessage":"429 Monthly Google AI Ultra allowance reached (resets in 1d 2h). Use a Gemini API key until then."`, &providerLimit{Provider: "google-ai-ultra", ResetsAt: "2026-09-23T16:00:00Z"}},
		{"wrapped HTTP status", `"provider":"openai","stopReason":"error","errorMessage":"OpenAI (429): synthetic-secret"`, &providerLimit{Provider: "openai"}},
		{"api limit", `"provider":"anthropic","stopReason":"error","errorMessage":"429 {\"type\":\"rate_limit_error\",\"message\":\"synthetic-secret\"}"`, &providerLimit{Provider: "anthropic"}},
		{"ordinary reasoning", `"provider":"claude-bridge","stopReason":"stop","content":[{"type":"thinking","thinking":"Check whether the tests cover rate limit errors."}]`, nil},
		{"redacted thinking", `"provider":"claude-bridge","stopReason":"stop","content":[{"type":"thinking","thinking":"You've hit your limit","redacted":true}]`, nil},
		{"unrelated error", `"provider":"openai-codex","stopReason":"error","errorMessage":"529 overloaded"`, nil},
		{"abort wins", `"provider":"claude-bridge","stopReason":"aborted","content":[{"type":"thinking","thinking":"You've hit your limit"}]`, nil},
	} {
		t.Run(tc.name, func(t *testing.T) {
			e := nativeBlocks(nativeEntry{ID: "entry_1", Type: "message", Timestamp: "2026-09-22T14:00:00Z", Message: json.RawMessage(`{"role":"assistant",` + tc.fields + `}`)})
			if got := e.ProviderLimit; (got == nil) != (tc.want == nil) || got != nil && *got != *tc.want {
				t.Fatalf("provider limit = %+v, want %+v", got, tc.want)
			}
			payload := nativeEntryPayload(e)
			if got, _ := payload["provider_limit"].(*providerLimit); got != e.ProviderLimit {
				t.Fatalf("journal lost provider limit: %+v", got)
			}
			for _, wire := range []any{e, payload} {
				b, _ := json.Marshal(wire)
				if strings.Contains(string(b), "synthetic-secret") {
					t.Fatal("raw provider error reached browser")
				}
			}
		})
	}
}

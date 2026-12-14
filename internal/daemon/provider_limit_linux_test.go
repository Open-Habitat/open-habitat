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
		{"bridge terminal instant", `"provider":"claude-bridge","stopReason":"error","errorMessage":"Claude quota exceeded — rate limit (five_hour) — resets 2026-12-13T23:15:00.000Z: synthetic-secret"`, &providerLimit{Provider: "claude-bridge", ResetsAt: "2026-12-13T23:15:00Z"}},
		{"absolute block reset supersedes clock-only error", `"provider":"claude-bridge","stopReason":"error","errorMessage":"Claude quota exceeded — rate limit (five_hour) — resets 12:15:00 AM: synthetic-secret","content":[{"type":"text","text":"You've hit your limit · resets 2026-12-14T00:15:00.125+14:00"}]`, &providerLimit{Provider: "claude-bridge", ResetsAt: "2026-12-14T00:15:00.125+14:00"}},
		{"synthetic text adds reset missing from error", `"provider":"claude-bridge","stopReason":"error","errorMessage":"rate_limit_error synthetic-secret","content":[{"type":"text","text":"You're out of extra usage · resets 6:30pm"}]`, &providerLimit{Provider: "claude-bridge", ResetClock: "6:30pm"}},
		{"codex relative reset", `"provider":"openai-codex","stopReason":"error","errorMessage":"You have hit your ChatGPT usage limit (plus plan). Try again in ~403 min.","content":[]`, &providerLimit{Provider: "openai-codex", ResetsAt: "2026-09-22T20:43:00Z"}},
		{"codex structured reset", `"provider":"openai-codex","stopReason":"error","errorMessage":"429 {\"error\":{\"type\":\"usage_limit_reached\",\"resets_at\":1790096400,\"detail\":\"synthetic-secret\"}}"`, &providerLimit{Provider: "openai-codex", ResetsAt: "2026-09-22T17:00:00Z"}},
		{"google plan reset", `"provider":"google-ai-ultra","stopReason":"error","errorMessage":"429 Monthly Google AI Ultra allowance reached (resets in 1d 2h). Use a Gemini API key until then."`, &providerLimit{Provider: "google-ai-ultra", ResetsAt: "2026-09-23T16:00:00Z"}},
		{"wrapped HTTP status", `"provider":"openai","stopReason":"error","errorMessage":"OpenAI (429): synthetic-secret"`, &providerLimit{Provider: "openai"}},
		{"api limit", `"provider":"anthropic","stopReason":"error","errorMessage":"429 {\"type\":\"rate_limit_error\",\"message\":\"synthetic-secret\"}"`, &providerLimit{Provider: "anthropic"}},
		{"warning-like reasoning is not a recorded warning", `"provider":"claude-bridge","stopReason":"stop","content":[{"type":"thinking","thinking":"Claude rate limit warning: 84% used (seven_day)"}]`, nil},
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

func TestBridgeProviderLimitNotification(t *testing.T) {
	const prefix = "Claude subscription rate limit reached (five_hour) — "
	for _, tc := range []struct {
		message string
		want    *providerLimit
	}{
		{"resets at 2026-12-13T23:15:00.000Z", &providerLimit{Provider: "claude-bridge", ResetsAt: "2026-12-13T23:15:00Z"}},
		{"resets at 12:00:00\u202fAM (Etc/GMT+8)", &providerLimit{Provider: "claude-bridge", ResetClock: "12:00:00 AM (Etc/GMT+8)"}},
		{"resets at 12:00 PM (UTC+05:30)", &providerLimit{Provider: "claude-bridge", ResetClock: "12:00 PM (UTC+05:30)"}},
		{"resets at 7:00:00 AM (Invalid/Zone)", &providerLimit{Provider: "claude-bridge", ResetClock: "7:00:00 AM"}},
		{"resets at unknown", &providerLimit{Provider: "claude-bridge"}},
		{"resets at 2026-02-29T01:15:00Z", &providerLimit{Provider: "claude-bridge"}},
		{"requests are now billed to Extra Usage until 2026-12-13T23:15:00Z", nil},
	} {
		t.Run(tc.message, func(t *testing.T) {
			got := bridgeProviderLimitNotification(prefix + tc.message)
			if (got == nil) != (tc.want == nil) || got != nil && *got != *tc.want {
				t.Fatalf("provider limit = %+v, want %+v", got, tc.want)
			}
		})
	}
}

func TestNativeUsageWarning(t *testing.T) {
	const prefix = `{"type":"custom","id":"abcdef12","customType":"oh-provider-usage-warning","data":`
	for _, data := range []string{
		`{"provider":"claude-bridge","window":"five_hour"}`,
		`{"provider":"claude-bridge","window":"five_hour","percent":101}`,
		`{"provider":"claude-bridge","window":"unexpected words","percent":84}`,
	} {
		if key, limit := nativeUsageWarning(json.RawMessage(prefix + data + `}`)); key != "" || limit != nil {
			t.Errorf("invalid warning was projected: %s %+v", key, limit)
		}
	}
	raw := json.RawMessage(prefix + `{"provider":"anthropic","window":"five_hour","percent":84,"resetsAt":1790096400,"providerHeader":"synthetic-secret"}}`)
	entry := nativeBlocks(nativeEntry{ID: "abcdef12", Type: "custom", Raw: raw})
	if got := entry.ProviderLimit; entry.StopReason != "" || got == nil || got.Provider != "anthropic" || got.ResetsAt != "2026-09-22T17:00:00Z" || got.Warning == nil || *got.Warning != (providerLimitWarning{Window: "five_hour", Percent: 84}) {
		t.Fatalf("bad non-terminal projection: %+v, limit %+v", entry, entry.ProviderLimit)
	}
	wire, _ := json.Marshal(nativeEntryPayload(entry))
	if strings.Contains(string(wire), "synthetic-secret") {
		t.Fatal("raw provider metadata reached browser")
	}
}

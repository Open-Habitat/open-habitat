//go:build linux

package daemon

import (
	"encoding/json"
	"regexp"
	"strings"
	"time"
)

// A wire opt-in keeps unextended list responses valid against older closed
// v1 schemas. Agent commands and action responses keep their original shape.
const scheduleAttentionHeader = "X-Open-Habitat-Schedule-Attention"

// Own thinking levels are an opt-in too: a browser of the previous version
// receives the closed old schedule shape and keeps validating it.
const scheduleThinkingHeader = "X-Open-Habitat-Schedule-Thinking"

// The bridge prefixes the terminal error only when Claude rejected its
// usage window. Match the metadata before the colon, not the error suffix.
var bridgeRunLimit = regexp.MustCompile(`^Claude quota exceeded — rate limit(?: \(([a-z0-9_]{1,32})\))?(?: — resets (.{1,80}?))?: `)

type scheduleFailureFact struct {
	Cause    string `json:"cause"`
	Model    string `json:"model,omitempty"`
	Window   string `json:"window,omitempty"`
	ResetsAt string `json:"resets_at,omitempty"`
}

func (f scheduleFailureFact) valid() bool {
	if f.Model != "" && !scheduleModel.MatchString(f.Model) {
		return false
	}
	switch f.Cause {
	case "provider_usage_limit":
		return (f.Window == "" || f.Window == "five_hour" || f.Window == "seven_day") && (f.ResetsAt == "" || validStamp(f.ResetsAt))
	case "provider_rate_limit", "provider_access_denied":
		return f.Window == "" && f.ResetsAt == ""
	}
	return false
}

// Only the terminal native assistant error of this run can supply this fact.
// A warning, a later account check, or a reset estimated from rounded minutes
// is not evidence that this attempt failed for that reason or at what time
// capacity returns. Retain the bounded classification, never the payload.
func scheduleFailureFromProvider(provider, model, text string, at time.Time) *scheduleFailureFact {
	text = strings.TrimSpace(prefixBytes(text, 8192))
	status := providerHTTPStatus(text)
	fact := &scheduleFailureFact{}
	if pair := provider + "/" + model; scheduleModel.MatchString(pair) {
		fact.Model = pair
	}
	if provider == "claude-bridge" {
		if m := bridgeRunLimit.FindStringSubmatch(text); m != nil {
			fact.Cause = "provider_usage_limit"
			if m[1] == "five_hour" || m[1] == "seven_day" {
				fact.Window = m[1]
			}
			// The pinned bridge patch keeps the SDK instant. Older Pi
			// sessions may only contain a clock reading, with no date.
			if reset := parseStamp(m[2]); !at.IsZero() && reset.After(at) {
				fact.ResetsAt = stamp(reset)
			}
			return fact
		}
	}
	if provider == "openai-codex" {
		// The Codex error envelope, when retained by Pi, includes Unix
		// seconds. Pi also emits a notice with a rounded retry estimate;
		// that notice establishes the cause but not an exact reset.
		body := text
		if start := strings.IndexByte(body, '{'); status == "429" && start >= 0 {
			body = body[start:]
		}
		var reply struct {
			Error struct {
				Type     string          `json:"type"`
				ResetsAt json.RawMessage `json:"resets_at"`
			} `json:"error"`
		}
		if (status == "" || status == "429") && json.Unmarshal([]byte(body), &reply) == nil && reply.Error.Type == "usage_limit_reached" {
			fact.Cause = "provider_usage_limit"
			var seconds int64
			if json.Unmarshal(reply.Error.ResetsAt, &seconds) == nil && !at.IsZero() && seconds > 0 && seconds <= 253402300799 && time.Unix(seconds, 0).After(at) {
				fact.ResetsAt = stamp(time.Unix(seconds, 0))
			}
			return fact
		}
		if strings.HasPrefix(strings.ToLower(text), "you have hit your chatgpt usage limit") && providerLimitNotice(text) {
			fact.Cause = "provider_usage_limit"
			return fact
		}
	}
	switch {
	case status == "429" || providerLimitNotice(text) || providerRateLimitEnvelope(text):
		fact.Cause = "provider_rate_limit"
	case modelAuthFailure(text):
		fact.Cause = "provider_access_denied"
	default:
		return nil
	}
	return fact
}

// providerRateLimitEnvelope recognizes providers such as Gemini whose raw
// failed-reply text is a JSON error envelope, optionally behind Pi's
// "got status: STATUS. " prefix, rather than a leading HTTP status number.
func providerRateLimitEnvelope(text string) bool {
	body := strings.TrimSpace(text)
	if strings.HasPrefix(body, "got status: ") {
		if _, rest, ok := strings.Cut(body, ". "); ok {
			body = strings.TrimSpace(rest)
		}
	}
	if !strings.HasPrefix(body, "{") {
		return false
	}
	var reply struct {
		Error struct {
			Code   int    `json:"code"`
			Status string `json:"status"`
		} `json:"error"`
	}
	if json.Unmarshal([]byte(body), &reply) != nil {
		return false
	}
	return reply.Error.Code == 429 || strings.EqualFold(reply.Error.Status, "RESOURCE_EXHAUSTED")
}

func (c *ConversationController) acknowledgeScheduleRun(id string, n int) (map[string]any, int, string) {
	found, changed := false, false
	err := changeSchedules(c.home, func(value *schedulesFile) (bool, error) {
		for i := range value.Schedules {
			s := &value.Schedules[i]
			if s.ID != id {
				continue
			}
			var target *scheduleRun
			for j := range s.Runs {
				r := &s.Runs[j]
				if r.N != n {
					continue
				}
				if r.State != "failed" || target != nil {
					return false, nil
				}
				target = r
			}
			if target != nil {
				found, changed = true, !target.Acknowledged
				target.Acknowledged = true
				return changed, nil
			}
			break
		}
		return false, nil
	})
	if err != nil {
		return nil, 503, "native_source_unavailable"
	}
	if !found {
		return nil, 404, "run_not_found"
	}
	// No timer rearm or settlement: only the person's attention changed.
	if changed && c.journal != nil {
		c.journal.appendInvalidation("")
	}
	return map[string]any{"schema_version": 1}, 0, ""
}

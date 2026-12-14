//go:build linux

package daemon

import (
	"encoding/json"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// The journal and history carry just the route and safe reset facts, not
// provider error payloads (which can include request details or secrets).
type providerLimit struct {
	Provider   string                `json:"provider,omitempty"`
	ResetsAt   string                `json:"resets_at,omitempty"`
	ResetClock string                `json:"reset_clock,omitempty"`
	Warning    *providerLimitWarning `json:"warning,omitempty"`
}

type providerLimitWarning struct {
	Window  string `json:"window"`
	Percent int    `json:"percent"`
}

const usageWarningType = "oh-provider-usage-warning"

var usageWarningWindow = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{0,31}$`)

// The same native fact reaches the live tail and the history projection.
// A warning is never inferred from ordinary model text or a failed reply.
func nativeUsageWarning(raw json.RawMessage) (string, *providerLimit) {
	var entry struct {
		Type       string `json:"type"`
		ID         string `json:"id"`
		CustomType string `json:"customType"`
		Data       struct {
			Provider string `json:"provider"`
			Window   string `json:"window"`
			Percent  *int   `json:"percent"`
			ResetsAt int64  `json:"resetsAt"`
		} `json:"data"`
	}
	if json.Unmarshal(raw, &entry) != nil || entry.Type != "custom" || entry.CustomType != usageWarningType || !entryIDPattern.MatchString(entry.ID) {
		return "", nil
	}
	d := entry.Data
	if !limitProviderID.MatchString(d.Provider) || !usageWarningWindow.MatchString(d.Window) || d.Percent == nil || *d.Percent < 0 || *d.Percent > 100 {
		return "", nil
	}
	limit := &providerLimit{Provider: d.Provider, Warning: &providerLimitWarning{Window: d.Window, Percent: *d.Percent}}
	if d.ResetsAt > 0 && d.ResetsAt <= 253402300799 {
		limit.ResetsAt = time.Unix(d.ResetsAt, 0).UTC().Format(time.RFC3339)
	}
	return entry.ID, limit
}

var (
	limitProviderID = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$`)
	limitError      = regexp.MustCompile(`(?i)\b(?:rate[-_ ]limit(?:ed|[-_ ](?:error|exceeded|reached)| (?:has been )?(?:hit|reached|exceeded))|too many requests|usage[-_ ]limit[-_ ](?:reached|exceeded)|subscription_sharing_(?:workplace_individual_)?usage_limit_exceeded|usage_not_included|insufficient_quota|quota exceeded|exceeded your (?:current )?quota|resource_exhausted|throttling error|monthly google ai ultra allowance reached)\b`)
	// Whole notice lines only: ordinary reasoning about rate limits is not
	// evidence of a provider failure. Both Claude Code and Pi Codex have
	// first-party wording that can also appear in saved assistant content.
	limitNotice       = regexp.MustCompile(`(?i)^(?:(?:you(?:'ve| have) (?:hit|reached) your (?:usage )?limit|you're out of extra usage|(?:usage|rate) limit (?:reached|exceeded)|claude subscription rate limit reached \([a-z0-9_]{1,32}\)|quota exceeded)(?:[.!]|\s*[·—-]\s*resets?\s+(?:at\s+)?(?:\d.+|unknown))?|you have hit your chatgpt usage limit(?: \([a-z0-9 _-]{1,24} plan\))?\.(?: try again in ~\d{1,6} min\.)?)$`)
	limitResetUnix    = regexp.MustCompile(`"resets_at"\s*:\s*([1-9][0-9]{9})\s*[,}]`)
	limitResetISO     = regexp.MustCompile(`(?i:\bresets?(?: at)?)\s+(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))\b`)
	limitResetClock   = regexp.MustCompile(`(?i)\bresets?(?: at)?\s+((?:0?[1-9]|1[0-2])(?:[:.][0-5]\d(?:[:.][0-5]\d)?)?[ \t]?(?:am|pm)\b|(?:[01]?\d|2[0-3])[:.][0-5]\d(?:[:.][0-5]\d)?\b)(?:\s*\(([A-Za-z0-9_+:/-]{1,40})\))?`)
	limitClockOffset  = regexp.MustCompile(`^(?:UTC|GMT)?[+-](?:[01]\d|2[0-3]):[0-5]\d$`)
	bridgeLimitNotify = regexp.MustCompile(`(?i)^Claude subscription rate limit reached \([a-z0-9_]{1,32}\) — resets at `)
	limitClockSpacing = strings.NewReplacer("\u00a0", " ", "\u202f", " ")
	limitRetryMinutes = regexp.MustCompile(`(?i)\btry again in ~(\d{1,6}) min\.`)
	limitUltraReset   = regexp.MustCompile(`(?i)\bresets in (?:(\d{1,4})d (\d{1,2})h|(\d{1,4})h (\d{1,2})m|(\d{1,4})m)\b`)
)

func providerLimitNotice(text string) bool {
	text = strings.TrimSpace(text)
	return len(text) <= 256 && !strings.ContainsAny(text, "\r\n") &&
		limitNotice.MatchString(strings.ReplaceAll(strings.Trim(text, "*"), "’", "'"))
}

// Extra Usage notifications are not terminal notices: the turn can proceed.
func bridgeProviderLimitNotification(text string) *providerLimit {
	if !bridgeLimitNotify.MatchString(text) {
		return nil
	}
	return parseProviderLimit("claude-bridge", text, "", false)
}

func parseProviderLimit(provider, text, timestamp string, failure bool) *providerLimit {
	text = strings.TrimSpace(prefixBytes(text, 8192))
	if !providerLimitNotice(text) && !(failure && (providerHTTPStatus(text) == "429" || limitError.MatchString(text))) {
		return nil
	}
	out := &providerLimit{}
	if limitProviderID.MatchString(provider) {
		out.Provider = provider
	}
	if m := limitResetUnix.FindStringSubmatch(text); m != nil {
		seconds, _ := strconv.ParseInt(m[1], 10, 64)
		out.ResetsAt = time.Unix(seconds, 0).UTC().Format(time.RFC3339)
	} else if m := limitResetISO.FindStringSubmatch(text); m != nil {
		if at, err := time.Parse(time.RFC3339, m[1]); err == nil && at.Year() > 0 {
			out.ResetsAt = at.Format(time.RFC3339Nano)
		}
	} else if m := limitResetClock.FindStringSubmatch(limitClockSpacing.Replace(text)); m != nil {
		out.ResetClock = strings.Join(strings.Fields(m[1]), " ")
		if zone := m[2]; zone != "" && zone != "Local" {
			if _, err := time.LoadLocation(zone); err == nil || limitClockOffset.MatchString(zone) {
				out.ResetClock += " (" + zone + ")"
			}
		}
	} else if provider == "openai-codex" {
		// Pi Codex turns resets_at into rounded minutes. Anchor the estimate
		// to when Pi saved the error, not to when someone opens the history.
		if m := limitRetryMinutes.FindStringSubmatch(text); m != nil {
			minutes, _ := strconv.Atoi(m[1])
			out.ResetsAt = limitResetAfter(timestamp, time.Duration(minutes)*time.Minute)
		}
	} else if provider == "google-ai-ultra" {
		if m := limitUltraReset.FindStringSubmatch(text); m != nil {
			days, _ := strconv.Atoi(m[1])
			hours, _ := strconv.Atoi(m[2] + m[3])
			minutes, _ := strconv.Atoi(m[4] + m[5])
			out.ResetsAt = limitResetAfter(timestamp, time.Duration(24*days+hours)*time.Hour+time.Duration(minutes)*time.Minute)
		}
	}
	return out
}

func limitResetAfter(timestamp string, delay time.Duration) string {
	at, err := time.Parse(time.RFC3339Nano, timestamp)
	if err != nil {
		return ""
	}
	reset := at.Add(delay).UTC()
	if reset.Year() < 1 || reset.Year() > 9999 {
		return ""
	}
	return reset.Format(time.RFC3339)
}

func (l *providerLimit) hasReset() bool {
	return l != nil && (l.ResetsAt != "" || l.ResetClock != "")
}

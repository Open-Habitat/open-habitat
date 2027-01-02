//go:build linux

package daemon

import (
	"context"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/deathsig"
)

const claudeEndHeader = "X-Open-Habitat-Claude-End"
const claudeEndTimeout = 5 * time.Second
const claudeProvider = "claude-bridge"

type claudeEnd struct {
	State       string `json:"state"`
	LastSureDay string `json:"last_sure_day,omitempty"`
}

// Claude prints UTC calendar labels before the parenthesis, not instants.
// The timestamp describes only the later end. Never derive the earlier date
// from it, or let any of the rest of auth status cross the daemon boundary.
const claudeEndDate = `(\d{4}-\d{2}-\d{2})`
const claudeEndInstant = ` \((\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z)\)`

var claudeEndRange = regexp.MustCompile(`^between ` + claudeEndDate + ` and ` + claudeEndDate + claudeEndInstant + `$`)
var claudeEndAnyDay = regexp.MustCompile(`^any day now, by ` + claudeEndDate + claudeEndInstant + `$`)

func claudeEndValidLater(day, instant string) bool {
	t, err := time.Parse(time.RFC3339Nano, instant)
	return err == nil && t.Year() > 0 && t.Format(time.DateOnly) == day
}

func parseClaudeEnd(output string) claudeEnd {
	var result claudeEnd
	found := false
	for line := range strings.SplitSeq(output, "\n") {
		line = strings.TrimSuffix(line, "\r")
		ended := strings.HasPrefix(line, "Sign-in may have ended:")
		if !ended && !strings.HasPrefix(line, "Sign-in ends:") {
			continue
		}
		if found {
			return claudeEnd{}
		}
		found = true
		value, _ := strings.CutPrefix(line, "Sign-in ends: ")
		if ended {
			value, _ = strings.CutPrefix(line, "Sign-in may have ended: ")
		}
		if !ended && value == "any day now" {
			result.State = "any_day"
		} else if !ended && value == "may have ended" {
			result.State = "may_have_ended"
		} else if m := claudeEndAnyDay.FindStringSubmatch(value); !ended && m != nil && claudeEndValidLater(m[1], m[2]) {
			result.State = "any_day"
		} else {
			m := claudeEndRange.FindStringSubmatch(value)
			if m == nil {
				return claudeEnd{}
			}
			first, err1 := time.Parse(time.DateOnly, m[1])
			last, err2 := time.Parse(time.DateOnly, m[2])
			day := first.AddDate(0, 0, -1)
			if err1 != nil || err2 != nil || !last.After(first) || !claudeEndValidLater(m[2], m[3]) || day.Year() <= 0 {
				return claudeEnd{}
			}
			if ended {
				result.State = "may_have_ended"
			} else {
				result = claudeEnd{State: "dated", LastSureDay: day.Format(time.DateOnly)}
			}
		}
	}
	return result
}

func (a *claudeLogin) signInEnd(ctx context.Context, budget time.Duration) claudeEnd {
	if a.validate() != nil {
		return claudeEnd{}
	}
	ctx, cancel := context.WithTimeout(ctx, budget)
	defer cancel()
	var out limitedOutput
	cmd := a.command(ctx, "auth", "status", "--text")
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	cmd.Cancel = func() error { return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL) }
	cmd.Stdout = &out
	if deathsig.Run(cmd, syscall.SIGTERM) != nil || ctx.Err() != nil || out.overflow {
		return claudeEnd{}
	}
	return parseClaudeEnd(string(out.data))
}

// One transient observation per daemon per UTC day (including an unknown
// result), plus an immediate read after Habitat's native sign-in completes.
// The browser uses its local calendar to choose the day to show.
// Serialize with renewal so a read started under the old sign-in cannot
// replace a renewed result. HTTP request cancellation does not poison the
// shared observation for the day.
type claudeEndObservation struct {
	mu      sync.Mutex
	day     string
	started bool
	value   claudeEnd
	read    func(context.Context) claudeEnd
	allowed func() bool
	changed func()
	now     func() time.Time
}

func (o *claudeEndObservation) observe(ctx context.Context, renewed, onlyIfRead bool) claudeEnd {
	o.mu.Lock()
	defer o.mu.Unlock()
	if onlyIfRead && !o.started {
		return claudeEnd{}
	}
	o.started = true
	if !o.allowed() {
		// If the rule changes again, don't reuse an observation from before
		// the pause. A sign-in elsewhere could have happened meanwhile.
		old := o.value
		o.day, o.value = "", claudeEnd{}
		if old.State != "" && !renewed {
			o.changed()
		}
		return claudeEnd{}
	}
	day := o.now().UTC().Format(time.DateOnly)
	if day != o.day || renewed {
		old := o.value
		o.day, o.value = day, o.read(ctx)
		if !o.allowed() {
			o.day, o.value = "", claudeEnd{}
		}
		// Sign-in already publishes the native authentication invalidation.
		if old != o.value && !renewed {
			o.changed()
		}
	}
	return o.value
}

// Open pages also need the next day's observation when otherwise idle. No
// CLI child starts until a supported browser asks (or sign-in completes).
func (o *claudeEndObservation) watch(ctx context.Context) {
	tick := time.NewTicker(time.Minute)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
			o.observe(ctx, false, true)
		}
	}
}

type claudeEndView struct {
	claudeEnd
	RecentlyUsed bool `json:"recently_used"`
}

// Active branch facts are free when already needed by the snapshot. Include
// recently changed closed and archived sessions as well: leaving a
// conversation is not evidence that the person has stopped using Claude.
// Reuse the snapshot's per-file facts and bound the extra work on cold files.
func recentClaudeUse(ctx context.Context, now time.Time, scans []branchScan, sessions []nativeSession, home string, uid int, facts *sessionFileFacts) bool {
	cutoff := now.Add(-28 * 24 * time.Hour)
	for _, scan := range scans {
		if scan.claudeAt > cutoff.UnixMilli() {
			return true
		}
	}
	if facts == nil {
		return false
	}
	assigned := filepath.Join(home, subscriptionHistoryRoot)
	var candidates []nativeSession
	for _, s := range sessions {
		if s.state == "readable" && parseStamp(s.changedAt).After(cutoff) && !insidePath(s.path, assigned) {
			candidates = append(candidates, s)
		}
	}
	slices.SortFunc(candidates, func(a, b nativeSession) int {
		return parseStamp(b.changedAt).Compare(parseStamp(a.changedAt))
	})
	ctx, cancel := context.WithTimeout(ctx, 600*time.Millisecond)
	defer cancel()
	for _, s := range candidates {
		if ctx.Err() != nil {
			break
		}
		if scan, ok := facts.branchContext(ctx, s.path, uid); ok && scan.claudeAt > cutoff.UnixMilli() {
			return true
		}
	}
	return false
}

//go:build linux

package daemon

import (
	"context"
	_ "embed"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"
	"unicode"

	"github.com/open-habitat/open-habitat/internal/deathsig"
	"github.com/open-habitat/open-habitat/internal/transport"
)

const SubscriptionUsagePath = "/api/v1/account/subscription-usage"
const subscriptionUsageFeature = "subscription-usage"

//go:embed claude_usage_helper.mjs
var claudeUsageHelper string

type subscriptionMeter struct {
	Kind     string  `json:"kind"`
	Label    string  `json:"label,omitempty"`
	Scope    string  `json:"scope,omitempty"`
	Percent  float64 `json:"percent"`
	StartsAt string  `json:"starts_at,omitempty"`
	ResetsAt string  `json:"resets_at,omitempty"`
	IsActive bool    `json:"is_active,omitempty"`
}

// What a probe can say beside the contract's states. A service the person has
// no credential for is no subscription of theirs, so its row is left out;
// a credential that could not be read is an unknown row that says so.
const (
	usageAbsent     = "absent"
	usageUnreadable = "unreadable"
)

type subscriptionSnapshot struct {
	Provider   string              `json:"provider"`
	State      string              `json:"state"`
	Reason     string              `json:"reason,omitempty"`
	MeasuredAt string              `json:"measured_at,omitempty"`
	Meters     []subscriptionMeter `json:"meters"`
}

// One in-memory fallback for this daemon's own native login. The stamp
// includes ctime as well as mtime, so even restoring a file's mtime after
// a login change does not resurrect the previous account's figures.
type claudeUsageStamp struct {
	dev, ino     uint64
	change, edit syscall.Timespec
}

type claudeUsage struct {
	mu     sync.Mutex
	flight *claudeUsageFlight
	stamp  claudeUsageStamp
	last   subscriptionSnapshot
	native func() (claudeUsageStamp, string)
	read   func(context.Context) []subscriptionMeter
}

type claudeUsageFlight struct {
	stamp claudeUsageStamp
	done  chan struct{}
	value subscriptionSnapshot
}

func newClaudeUsage(device *PiDevice) *claudeUsage {
	login := &claudeLogin{device: device}
	return &claudeUsage{
		native: func() (claudeUsageStamp, string) {
			file := filepath.Join(device.Home, ".claude", ".credentials.json")
			info, err := os.Lstat(file)
			if os.IsNotExist(err) {
				return claudeUsageStamp{}, usageAbsent
			}
			if err != nil || !info.Mode().IsRegular() || info.Mode().Perm()&0077 != 0 {
				return claudeUsageStamp{}, usageUnreadable
			}
			stat, ok := info.Sys().(*syscall.Stat_t)
			if !ok || stat.Uid != uint32(os.Geteuid()) {
				return claudeUsageStamp{}, usageUnreadable
			}
			if login.validate() != nil {
				return claudeUsageStamp{}, "unknown"
			}
			return claudeUsageStamp{stat.Dev, stat.Ino, stat.Ctim, stat.Mtim}, ""
		},
		read: func(ctx context.Context) []subscriptionMeter {
			ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
			defer cancel()
			root := filepath.Dir(filepath.Dir(device.Node))
			cmd := exec.CommandContext(ctx, device.Node, "--input-type=module", "-e", claudeUsageHelper,
				filepath.Join(root, "node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs"), login.binary())
			cmd.Dir = "/"
			// Use the daemon's own native Claude login, never ambient API keys,
			// SDK options or a workspace's Claude settings.
			// The broad traffic opt-out also blocks Claude's explicit /usage
			// request, leaving the report without subscription limits.
			cmd.Env = append(claudeCommandEnv(device.Home), "DISABLE_AUTOUPDATER=1", "DISABLE_ERROR_REPORTING=1")
			cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
			cmd.Cancel = func() error { return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL) }
			cmd.WaitDelay = time.Second
			var out limitedOutput
			cmd.Stdout, cmd.Stderr = &out, io.Discard
			if err := deathsig.Run(cmd, syscall.SIGTERM); err != nil || out.overflow {
				return nil
			}
			return decodeClaudeMeters(out.data)
		},
	}
}

func decodeClaudeMeters(data []byte) []subscriptionMeter {
	var rows []struct {
		subscriptionMeter
		Percent *float64 `json:"percent"`
	}
	if json.Unmarshal(data, &rows) != nil || rows == nil || len(rows) > 32 {
		return nil
	}
	meters := make([]subscriptionMeter, 0, len(rows))
	for _, row := range rows {
		meter := row.subscriptionMeter
		if row.Percent == nil || *row.Percent < 0 || *row.Percent > 100 || !usageWarningWindow.MatchString(meter.Kind) {
			return nil
		}
		meter.Percent = *row.Percent
		meter.Label = safeUsageLabel(meter.Label)
		meter.Scope = safeUsageLabel(meter.Scope)
		start, end := usageInstant(meter.StartsAt), usageInstant(meter.ResetsAt)
		// These named Claude windows have fixed lengths. Don't guess for a
		// future window kind or when there is no renewal time.
		if meter.StartsAt == "" && !end.IsZero() {
			switch meter.Kind {
			case "session":
				start = end.Add(-5 * time.Hour)
			case "weekly_all", "weekly_scoped":
				start = end.Add(-7 * 24 * time.Hour)
			}
		}
		meter.StartsAt, meter.ResetsAt = "", ""
		if !end.IsZero() {
			meter.ResetsAt = end.Format(time.RFC3339Nano)
			if !start.IsZero() && start.Year() > 0 && start.Before(end) {
				meter.StartsAt = start.Format(time.RFC3339Nano)
			}
		}
		meters = append(meters, meter)
	}
	return meters
}

func usageInstant(value string) time.Time {
	at, err := time.Parse(time.RFC3339Nano, value)
	if err != nil || at.Year() < 1 {
		return time.Time{}
	}
	return at.UTC()
}

func safeUsageLabel(s string) string {
	if len(s) > 160 || strings.ContainsFunc(s, func(r rune) bool {
		return unicode.IsControl(r) || unicode.Is(unicode.Cf, r)
	}) {
		return ""
	}
	return strings.TrimSpace(s)
}

func emptyClaudeUsage(state string) subscriptionSnapshot {
	return subscriptionSnapshot{Provider: "claude", State: state, Meters: []subscriptionMeter{}}
}

func (u *claudeUsage) snapshot(ctx context.Context) subscriptionSnapshot {
	for range 2 {
		if ctx.Err() != nil {
			break
		}
		if value := u.observe(ctx); value.State != "" {
			return value
		}
	}
	return emptyClaudeUsage("unknown")
}

func (u *claudeUsage) observe(ctx context.Context) subscriptionSnapshot {
	u.mu.Lock()
	stamp, state := u.native()
	if state != "" || stamp != u.stamp {
		u.last = subscriptionSnapshot{}
		u.stamp = stamp
	}
	if state != "" {
		u.mu.Unlock()
		return emptyClaudeUsage(state)
	}
	if flight := u.flight; flight != nil {
		u.mu.Unlock()
		select {
		case <-ctx.Done():
			return emptyClaudeUsage("unknown")
		case <-flight.done:
		}
		// The menu can close as the page opens; a cancelled read must not
		// leave the new view stranded on that request's failure.
		if flight.stamp != stamp || flight.value.State == "" {
			return subscriptionSnapshot{}
		}
		u.mu.Lock()
		defer u.mu.Unlock()
		current, state := u.native()
		if state != "" || current != stamp || u.stamp != stamp {
			return emptyClaudeUsage("unknown")
		}
		return flight.value
	}
	flight := &claudeUsageFlight{stamp: stamp, done: make(chan struct{})}
	u.flight = flight
	u.mu.Unlock()

	meters := u.read(ctx)
	u.mu.Lock()
	defer u.mu.Unlock()
	defer close(flight.done)
	u.flight = nil
	current, state := u.native()
	if state != "" || current != stamp || u.stamp != stamp {
		u.last = subscriptionSnapshot{}
		u.stamp = current
		if state == "" {
			// The SDK may renew the native OAuth token. Read once more
			// against the new stamp rather than trusting mixed observations.
			return subscriptionSnapshot{}
		}
		return emptyClaudeUsage(state)
	}
	if meters == nil {
		last := u.fallback(stamp)
		if ctx.Err() == nil {
			flight.value = last
		}
		return last
	}
	u.last = subscriptionSnapshot{Provider: "claude", State: "fresh", MeasuredAt: time.Now().UTC().Format(time.RFC3339Nano), Meters: meters}
	flight.value = u.last
	return u.last
}

func (u *claudeUsage) fallback(stamp claudeUsageStamp) subscriptionSnapshot {
	if stamp != u.stamp || u.last.MeasuredAt == "" || time.Since(usageInstant(u.last.MeasuredAt)) > 24*time.Hour {
		return emptyClaudeUsage("unknown")
	}
	last := u.last
	last.State = "stale"
	return last
}

type subscriptionProbe func(context.Context) subscriptionSnapshot

func subscriptionUsageHandler(cfg transport.Config, trusted func(*http.Request) bool, probes ...subscriptionProbe) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !historyAuthorized(cfg, trusted, r) || cfg.UID != os.Geteuid() || cfg.Home == "" {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		if r.Method != http.MethodGet || r.URL.Path != SubscriptionUsagePath || r.URL.EscapedPath() != SubscriptionUsagePath || r.URL.ForceQuery || r.URL.RawQuery != "" || len(r.TransferEncoding) != 0 || r.ContentLength != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if !experimentOn(cfg.Home, subscriptionUsageFeature) {
			snapshotError(w, 404, "not_found")
			return
		}
		// The ordinary socket write deadline is shorter than a cold native
		// read. Bound the group independently and let each provider finish
		// without waiting for the others to start.
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(16 * time.Second))
		ctx, cancel := context.WithTimeout(r.Context(), 13*time.Second)
		defer cancel()
		rows := make([]subscriptionSnapshot, len(probes))
		var group sync.WaitGroup
		for i, probe := range probes {
			group.Go(func() { rows[i] = probe(ctx) })
		}
		group.Wait()
		historyJSON(w, map[string]any{"schema_version": 1, "subscriptions": connectedUsage(rows)})
	})
}

// connectedUsage is the rows of the services the person has connected, each
// unknown one with its reason.
func connectedUsage(rows []subscriptionSnapshot) []subscriptionSnapshot {
	out := make([]subscriptionSnapshot, 0, len(rows))
	for _, row := range rows {
		switch row.State {
		case usageAbsent:
			continue
		case usageUnreadable:
			row.State, row.Reason = "unknown", "login_unreadable"
		case "unknown":
			row.Reason = "no_report"
		}
		out = append(out, row)
	}
	return out
}

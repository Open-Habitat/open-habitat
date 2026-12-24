//go:build linux

package daemon

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/deathsig"
)

const (
	codexSubscription       = "codex"
	antigravitySubscription = "antigravity"
	openCodeGoSubscription  = "opencode-go"
	usageOutputLimit        = 256 << 10
	usageProbeTimeout       = 10 * time.Second
)

func nativeUsageSnapshot(provider, state string, meters []subscriptionMeter) subscriptionSnapshot {
	if len(meters) == 0 || len(meters) > 32 {
		return subscriptionSnapshot{Provider: provider, State: state, Meters: []subscriptionMeter{}}
	}
	return subscriptionSnapshot{Provider: provider, State: "fresh", MeasuredAt: time.Now().UTC().Format(time.RFC3339Nano), Meters: meters}
}

func usagePercent(p *float64, max float64) bool {
	return p != nil && *p >= 0 && *p <= max
}

func setUsageWindow(m *subscriptionMeter, end time.Time, duration time.Duration) {
	if end.IsZero() || end.Year() < 1 || end.Year() > 9999 {
		return
	}
	m.ResetsAt = end.UTC().Format(time.RFC3339Nano)
	if start := end.Add(-duration); duration > 0 && start.Year() > 0 {
		m.StartsAt = start.UTC().Format(time.RFC3339Nano)
	}
}

// Only the mapped user's own CLI (including the vendor's per-user install)
// or a system install. Never take a workspace, path, command or environment
// from the request. Ambient model keys and environment overrides stay out;
// the CLIs still read the person's own native configuration.
func nativeUsageCommand(ctx context.Context, home, name string, args ...string) *exec.Cmd {
	dirs := []string{filepath.Join(home, ".local", "bin"), "/usr/local/bin", "/usr/bin", "/bin"}
	for _, dir := range dirs {
		path, err := exec.LookPath(filepath.Join(dir, name))
		if err != nil {
			continue
		}
		cmd := exec.CommandContext(ctx, path, args...)
		cmd.Dir = "/"
		cmd.Env = []string{"HOME=" + home, "PATH=" + strings.Join(dirs, ":"), "BROWSER=/bin/false", "LC_ALL=C", "AGY_CLI_DISABLE_AUTO_UPDATE=true"}
		// Use only the mapped user's native keyring session, if it exists.
		runtime := "/run/user/" + strconv.Itoa(os.Geteuid())
		cmd.Env = append(cmd.Env, "XDG_RUNTIME_DIR="+runtime, "DBUS_SESSION_BUS_ADDRESS=unix:path="+runtime+"/bus")
		cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
		cmd.Cancel = func() error { return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL) }
		cmd.WaitDelay = time.Second
		return cmd
	}
	return nil
}

// Bound native work per provider even when multiple tabs ask at once. Do
// not share a completed probe with another request: a CLI login can change
// without any stable credential generation Habitat can observe.
func serialUsage(provider string, probe subscriptionProbe) subscriptionProbe {
	gate := make(chan struct{}, 1)
	return func(ctx context.Context) subscriptionSnapshot {
		select {
		case gate <- struct{}{}:
			defer func() { <-gate }()
		case <-ctx.Done():
			return nativeUsageSnapshot(provider, "unknown", nil)
		}
		if ctx.Err() != nil {
			return nativeUsageSnapshot(provider, "unknown", nil)
		}
		return probe(ctx)
	}
}

func codexUsage(home string) subscriptionProbe {
	return func(ctx context.Context) subscriptionSnapshot {
		ctx, cancel := context.WithTimeout(ctx, usageProbeTimeout)
		defer cancel()
		cmd := nativeUsageCommand(ctx, home, "codex", "app-server", "--listen", "stdio://",
			"-c", `model_provider="openai"`, "-c", "analytics.enabled=false")
		if cmd == nil {
			return nativeUsageSnapshot(codexSubscription, usageAbsent, nil)
		}
		state, meters := readCodexUsage(ctx, cmd)
		return nativeUsageSnapshot(codexSubscription, state, meters)
	}
}

func readCodexUsage(ctx context.Context, cmd *exec.Cmd) (string, []subscriptionMeter) {
	input, err := cmd.StdinPipe()
	if err != nil {
		return "unknown", nil
	}
	defer input.Close()
	output, err := cmd.StdoutPipe()
	if err != nil {
		return "unknown", nil
	}
	defer output.Close()
	if deadline, ok := ctx.Deadline(); ok {
		// Close out even if a descendant inherits a pipe and leaves the group.
		_ = input.(*os.File).SetWriteDeadline(deadline)
		_ = output.(*os.File).SetReadDeadline(deadline)
	}
	if err := deathsig.Start(cmd, syscall.SIGTERM); err != nil {
		return "unknown", nil
	}
	defer func() {
		input.Close()
		// Even a child ignoring EOF must not keep the browser read alive.
		_ = cmd.Cancel()
		_ = cmd.Wait()
	}()
	scanner := bufio.NewScanner(io.LimitReader(output, usageOutputLimit))
	scanner.Buffer(make([]byte, 4096), usageOutputLimit)
	send := func(message string) bool {
		_, err := io.WriteString(input, message+"\n")
		return err == nil
	}
	reply := func(id int) json.RawMessage {
		for scanner.Scan() {
			var msg struct {
				ID     int             `json:"id"`
				Result json.RawMessage `json:"result"`
				Error  json.RawMessage `json:"error"`
			}
			if json.Unmarshal(scanner.Bytes(), &msg) == nil && msg.ID == id {
				if msg.Error != nil || len(msg.Result) == 0 || bytes.Equal(msg.Result, []byte("null")) {
					return nil
				}
				return msg.Result
			}
		}
		return nil
	}
	if !send(`{"id":1,"method":"initialize","params":{"clientInfo":{"name":"open_habitat","version":"1"}}}`) || reply(1) == nil ||
		!send(`{"method":"initialized"}`) || !send(`{"id":2,"method":"account/read","params":{"refreshToken":false}}`) {
		return "unknown", nil
	}
	var account struct {
		Account json.RawMessage `json:"account"`
	}
	if json.Unmarshal(reply(2), &account) != nil || len(account.Account) == 0 {
		return "unknown", nil
	}
	if bytes.Equal(account.Account, []byte("null")) {
		return usageAbsent, nil
	}
	var auth struct {
		Type string `json:"type"`
	}
	if json.Unmarshal(account.Account, &auth) != nil || auth.Type == "" {
		return "unknown", nil
	}
	if auth.Type != "chatgpt" { // an API key has no subscription
		return usageAbsent, nil
	}
	if !send(`{"id":3,"method":"account/rateLimits/read"}`) {
		return "unknown", nil
	}
	return "unknown", decodeCodexMeters(reply(3))
}

type codexWindow struct {
	Used    *float64 `json:"usedPercent"`
	Minutes int64    `json:"windowDurationMins"`
	Reset   int64    `json:"resetsAt"`
}

type codexBucket struct {
	Name               string `json:"limitName"`
	Primary, Secondary *codexWindow
}

func decodeCodexMeters(data []byte) []subscriptionMeter {
	var result struct {
		Legacy  codexBucket            `json:"rateLimits"`
		Buckets map[string]codexBucket `json:"rateLimitsByLimitId"`
	}
	if json.Unmarshal(data, &result) != nil || len(result.Buckets) > 32 {
		return nil
	}
	if len(result.Buckets) == 0 {
		result.Buckets = map[string]codexBucket{"codex": result.Legacy}
	}
	ids := make([]string, 0, len(result.Buckets))
	for id := range result.Buckets {
		if id != "codex" {
			ids = append(ids, id)
		}
	}
	slices.Sort(ids)
	if _, ok := result.Buckets["codex"]; ok {
		ids = append([]string{"codex"}, ids...)
	}
	var meters []subscriptionMeter
	for _, id := range ids {
		bucket := result.Buckets[id]
		scope := safeUsageLabel(bucket.Name)
		for i, window := range []*codexWindow{bucket.Primary, bucket.Secondary} {
			if window == nil || !usagePercent(window.Used, 100) {
				continue
			}
			kind := []string{"primary", "secondary"}[i]
			var duration time.Duration
			if window.Minutes > 0 && window.Minutes <= int64((365*24*time.Hour)/time.Minute) {
				duration = time.Duration(window.Minutes) * time.Minute
			}
			switch duration {
			case 5 * time.Hour:
				kind = "session"
			case 7 * 24 * time.Hour:
				kind = "weekly_all"
			}
			m := subscriptionMeter{Kind: kind, Percent: *window.Used, Scope: scope}
			if window.Reset > 0 {
				setUsageWindow(&m, time.Unix(window.Reset, 0), duration)
			}
			meters = append(meters, m)
		}
	}
	return meters
}

func antigravityUsage(home string) subscriptionProbe {
	return func(ctx context.Context) subscriptionSnapshot {
		ctx, cancel := context.WithTimeout(ctx, usageProbeTimeout)
		defer cancel()
		cmd := nativeUsageCommand(ctx, home, "agy", "usage", "--json")
		if cmd == nil {
			return nativeUsageSnapshot(antigravitySubscription, usageAbsent, nil)
		}
		var meters []subscriptionMeter
		out, err := cmd.StdoutPipe()
		if err == nil {
			defer out.Close()
			deadline, _ := ctx.Deadline()
			_ = out.(*os.File).SetReadDeadline(deadline)
		}
		if err == nil && deathsig.Start(cmd, syscall.SIGTERM) == nil {
			data, readErr := io.ReadAll(io.LimitReader(out, usageOutputLimit+1))
			if readErr != nil || len(data) > usageOutputLimit {
				_ = cmd.Cancel()
			}
			if cmd.Wait() == nil && readErr == nil && len(data) <= usageOutputLimit {
				meters = decodeAntigravityMeters(data)
			}
		}
		state := "unknown"
		if len(meters) == 0 && antigravitySignedOut(ctx, home) {
			state = usageAbsent
		}
		return nativeUsageSnapshot(antigravitySubscription, state, meters)
	}
}

// antigravitySignedOut asks the CLI itself, as the sign-in settings do: exit
// 1 says there is no sign-in, and any other failure says nothing.
func antigravitySignedOut(ctx context.Context, home string) bool {
	cmd := nativeUsageCommand(ctx, home, "agy", "login", "--status")
	if cmd == nil {
		return false
	}
	var exit *exec.ExitError
	return errors.As(deathsig.Run(cmd, syscall.SIGTERM), &exit) && ctx.Err() == nil && exit.ExitCode() == 1
}

func decodeAntigravityMeters(data []byte) []subscriptionMeter {
	var report struct {
		Status  string `json:"status"`
		Command struct {
			Name string `json:"name"`
			Data struct {
				Groups []struct {
					Name    string `json:"name"`
					Buckets []struct {
						Window    string   `json:"window"`
						Remaining *float64 `json:"remaining_fraction"`
						Reset     string   `json:"reset_time"`
					} `json:"buckets"`
				} `json:"groups"`
			} `json:"data"`
		} `json:"command"`
	}
	if json.Unmarshal(data, &report) != nil || report.Status != "SUCCESS" || report.Command.Name != "usage" {
		return nil
	}
	var meters []subscriptionMeter
	for _, group := range report.Command.Data.Groups {
		for _, bucket := range group.Buckets {
			if !usagePercent(bucket.Remaining, 1) {
				continue
			}
			var kind string
			var duration time.Duration
			switch bucket.Window {
			case "5h":
				kind, duration = "session", 5*time.Hour
			case "weekly":
				kind, duration = "weekly_all", 7*24*time.Hour
			default:
				continue // Counts and Enterprise per-model placeholders aren't subscription windows.
			}
			m := subscriptionMeter{Kind: kind, Scope: safeUsageLabel(group.Name), Percent: 100 * (1 - *bucket.Remaining)}
			if end := usageInstant(bucket.Reset); end.After(time.Unix(0, 0)) {
				setUsageWindow(&m, end, duration)
			}
			meters = append(meters, m)
		}
	}
	return meters
}

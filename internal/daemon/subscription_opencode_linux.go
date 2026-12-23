//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/netip"
	"os"
	"regexp"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/egress"
	"golang.org/x/sys/unix"
)

const openCodeGoUsageURL = "https://opencode.ai/inference/go/v1/usage"

var openCodeGoBearer = regexp.MustCompile(`^[A-Za-z0-9._~+/-]+={0,2}$`)

// Read only the literal Go API key the person already supplied to Pi. Do
// not resolve Pi's shell-backed keys, read other providers or borrow a site
// credential. Opening relative to the mapped home kernel-checks containment.
func openCodeGoKey(home string) (key, state string) {
	dir, err := unix.Open(home, unix.O_PATH|unix.O_DIRECTORY|unix.O_CLOEXEC|unix.O_NOFOLLOW, 0)
	if err != nil {
		return "", usageUnreadable
	}
	defer unix.Close(dir)
	fd, err := unix.Openat2(dir, ".pi/agent/auth.json", &unix.OpenHow{
		Flags:   unix.O_RDONLY | unix.O_CLOEXEC | unix.O_NONBLOCK,
		Resolve: unix.RESOLVE_BENEATH | unix.RESOLVE_NO_SYMLINKS,
	})
	if errors.Is(err, os.ErrNotExist) {
		return "", usageAbsent
	}
	if err != nil {
		return "", usageUnreadable
	}
	file := os.NewFile(uintptr(fd), "Pi auth storage")
	defer file.Close()
	var stat unix.Stat_t
	if unix.Fstat(fd, &stat) != nil || stat.Mode&unix.S_IFMT != unix.S_IFREG || stat.Mode&0077 != 0 || stat.Uid != uint32(os.Geteuid()) || stat.Nlink != 1 {
		return "", usageUnreadable
	}
	const limit = 1 << 20
	data, err := io.ReadAll(io.LimitReader(file, limit+1))
	if err != nil || len(data) > limit {
		return "", usageUnreadable
	}
	var auth map[string]json.RawMessage
	if json.Unmarshal(data, &auth) != nil || auth == nil {
		return "", usageUnreadable
	}
	raw, ok := auth[openCodeGoSubscription]
	if !ok {
		return "", usageAbsent
	}
	var goAuth struct{ Type, Key string }
	if json.Unmarshal(raw, &goAuth) != nil || goAuth.Type != "api_key" || len(goAuth.Key) > 2048 || !openCodeGoBearer.MatchString(goAuth.Key) {
		return "", usageUnreadable
	}
	return goAuth.Key, ""
}

func openCodeGoUsage(home string) subscriptionProbe {
	// No ambient proxy, no redirect, no configurable origin. Even resolved
	// addresses must pass Habitat's credential-bearing egress boundary.
	dialer := &net.Dialer{Timeout: 5 * time.Second, Control: func(_, addr string, _ syscall.RawConn) error {
		ip, err := netip.ParseAddrPort(addr)
		if err != nil || !egress.Allowed(ip.Addr(), false) {
			return errors.New("OpenCode destination unavailable")
		}
		return nil
	}}
	client := openCodeGoUsageClient(&http.Transport{DialContext: dialer.DialContext, DisableKeepAlives: true})
	return func(ctx context.Context) subscriptionSnapshot {
		key, state := openCodeGoKey(home)
		if state != "" {
			return nativeUsageSnapshot(openCodeGoSubscription, state, nil)
		}
		state, meters := readOpenCodeGoUsage(ctx, client, key)
		if current, currentState := openCodeGoKey(home); current != key {
			if currentState == "" {
				currentState = "unknown"
			}
			return nativeUsageSnapshot(openCodeGoSubscription, currentState, nil)
		}
		return nativeUsageSnapshot(openCodeGoSubscription, state, meters)
	}
}

func openCodeGoUsageClient(transport http.RoundTripper) *http.Client {
	return &http.Client{Transport: transport, Timeout: usageProbeTimeout, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}

func readOpenCodeGoUsage(ctx context.Context, client *http.Client, key string) (string, []subscriptionMeter) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, openCodeGoUsageURL, nil)
	if err != nil {
		return "unknown", nil
	}
	req.Header.Set("Authorization", "Bearer "+key)
	req.Header.Set("Accept", "application/json")
	res, err := client.Do(req)
	if err != nil {
		return "unknown", nil
	}
	defer res.Body.Close()
	if res.StatusCode == http.StatusUnauthorized {
		return "signed_out", nil
	}
	if res.StatusCode != http.StatusOK {
		return "unknown", nil
	}
	data, err := io.ReadAll(io.LimitReader(res.Body, usageOutputLimit+1))
	if err != nil || len(data) > usageOutputLimit {
		return "unknown", nil
	}
	return "unknown", decodeOpenCodeGoMeters(data)
}

func decodeOpenCodeGoMeters(data []byte) []subscriptionMeter {
	var result struct {
		Usage map[string]struct {
			Status  string   `json:"status"`
			Percent *float64 `json:"percent"`
			Reset   string   `json:"resetsAt"`
		} `json:"usage"`
	}
	if json.Unmarshal(data, &result) != nil {
		return nil
	}
	var meters []subscriptionMeter
	for _, period := range []struct {
		field, kind string
		duration    time.Duration
	}{
		{"rolling", "session", 5 * time.Hour}, {"weekly", "weekly_all", 7 * 24 * time.Hour}, {"monthly", "monthly", 0},
	} {
		w, ok := result.Usage[period.field]
		if !ok || (w.Status != "ok" && w.Status != "rate-limited") || !usagePercent(w.Percent, 100) {
			continue
		}
		m := subscriptionMeter{Kind: period.kind, Percent: *w.Percent}
		if w.Status == "rate-limited" {
			m.Percent = 100
		}
		setUsageWindow(&m, usageInstant(w.Reset), period.duration)
		meters = append(meters, m)
	}
	return meters
}

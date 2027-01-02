//go:build linux

package daemon

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestClaudeSignInEndCommand(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("native command runs as a mapped user")
	}
	home := t.TempDir()
	binary := filepath.Join(home, "claude")
	device := &PiDevice{Home: home, Node: "/node", Entry: "/entry", Manifest: "/manifest", FixtureHome: true}
	login := &claudeLogin{device: device, executable: binary}
	t.Setenv("ANTHROPIC_API_KEY", "must-not-inherit")
	for _, tc := range []struct {
		name, line, after string
		want              claudeEnd
	}{
		{"range", "Sign-in ends: between 2027-01-01 and 2027-01-04 (2027-01-04T17:04:11.000Z)", "", claudeEnd{"dated", "2026-12-31"}},
		{"leap", "Sign-in ends: between 2028-03-01 and 2028-03-04 (2028-03-04T00:00:00Z)", "", claudeEnd{"dated", "2028-02-29"}},
		{"any day", "Sign-in ends: any day now, by 2027-01-04 (2027-01-04T17:04:11.000Z)", "", claudeEnd{State: "any_day"}},
		{"may have ended", "Sign-in may have ended: between 2026-12-30 and 2027-01-02 (2027-01-02T17:04:11.000Z)", "", claudeEnd{State: "may_have_ended"}},
		{"short any", "Sign-in ends: any day now", "", claudeEnd{State: "any_day"}},
		{"short may", "Sign-in ends: may have ended", "", claudeEnd{State: "may_have_ended"}},
		{"absent", "", "", claudeEnd{}},
		{"json", `{"loginExpiresAt":"2027-01-04T17:04:11.000Z"}`, "", claudeEnd{}},
		{"in text", "Unknown: Sign-in ends: any day now", "", claudeEnd{}},
		{"unknown", "Sign-in ends: tomorrow", "", claudeEnd{}},
		{"invalid dates", "Sign-in ends: between 2027-02-30 and 2027-03-04 (2027-03-04T17:04:11.000Z)", "", claudeEnd{}},
		{"reversed", "Sign-in ends: between 2027-01-04 and 2027-01-03 (2027-01-03T17:04:11.000Z)", "", claudeEnd{}},
		{"duplicate", "Sign-in ends: any day now\nSign-in may have ended: unexpected", "", claudeEnd{}},
		{"failed", "Sign-in ends: any day now", "exit 8", claudeEnd{}},
		{"hang", "Sign-in ends: any day now", "sleep 30", claudeEnd{}},
		{"bounded output", "Sign-in ends: any day now", "head -c 9000 /dev/zero", claudeEnd{}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			script := `#!/bin/sh
[ "$*" = 'auth status --text' ] && [ -z "$ANTHROPIC_API_KEY" ] && [ "$HOME" = "$PWD" ] || exit 7
printf '%s\n' 'Login method: Claude Max account' 'Email: fixture@example.invalid' '` + tc.line + `'
printf '%s\n' 'Sign-in ends: secret fixture stderr' >&2
` + tc.after + "\n"
			if err := os.WriteFile(binary, []byte(script), 0700); err != nil {
				t.Fatal(err)
			}
			budget := claudeEndTimeout
			if tc.name == "hang" {
				budget = 100 * time.Millisecond
			}
			started := time.Now()
			if got := login.signInEnd(t.Context(), budget); got != tc.want {
				t.Fatalf("got %+v, want %+v", got, tc.want)
			}
			if tc.name == "hang" && time.Since(started) > 2*time.Second {
				t.Fatal("hanging native command outlasted its bounded cleanup")
			}
		})
	}
}

func TestClaudeEndObservationDayRenewalAndPause(t *testing.T) {
	first := time.Date(2026, 12, 31, 23, 58, 0, 0, time.UTC)
	day := first
	calls, notifications := 0, 0
	allowed := true
	value := claudeEnd{"dated", "2027-01-02"}
	o := claudeEndObservation{
		read:    func(context.Context) claudeEnd { calls++; return value },
		allowed: func() bool { return allowed },
		changed: func() { notifications++ },
		now:     func() time.Time { return day },
	}
	read := func(renew, idle bool) claudeEnd { return o.observe(t.Context(), renew, idle) }
	if read(false, true).State != "" || calls != 0 {
		t.Fatal("read before first supported browser")
	}
	var wg sync.WaitGroup
	for range 12 {
		wg.Go(func() {
			if got := read(false, false); got != value {
				t.Errorf("unexpected observation: %+v", got)
			}
		})
	}
	wg.Wait()
	if calls != 1 || notifications != 1 {
		t.Fatal(calls, notifications)
	}
	value = claudeEnd{"dated", "2027-01-28"}
	if got := read(true, false); got != value || calls != 2 || notifications != 1 {
		t.Fatal(got, calls, notifications)
	}
	value = claudeEnd{}
	day = first.Add(3 * time.Minute)
	if got := read(false, true); got.State != "" || calls != 3 || notifications != 2 {
		t.Fatal(got, calls, notifications)
	}
	if read(false, false).State != "" || calls != 3 {
		t.Fatal("unknown observation was not cached")
	}
	allowed = false
	value = claudeEnd{State: "any_day"}
	if read(true, false).State != "" || calls != 3 {
		t.Fatal("paused route was probed")
	}
	allowed = true
	if got := read(false, true); got != value || calls != 4 {
		t.Fatal("resumed route was not rechecked", got, calls)
	}
}

func TestClaudeEndRecentUse(t *testing.T) {
	now := time.Date(2027, 1, 2, 0, 0, 0, 0, time.UTC)
	old := now.AddDate(0, 0, -28).UnixMilli()
	scans := []branchScan{{claudeAt: old, works: map[string]int64{"openai-codex": now.UnixMilli()}}}
	used := func(at time.Time) bool {
		return recentClaudeUse(t.Context(), at, scans, nil, "", os.Geteuid(), nil)
	}
	if used(now) || !used(now.Add(-time.Millisecond)) {
		t.Fatal("four-week cutoff did not use only Claude history")
	}
	if got := parseClaudeEnd(strings.Repeat("Account details\n", 8)); got.State != "" {
		t.Fatal("unrelated human text counted as an ending")
	}
}

func TestClaudeEndRecentUseInClosedHistory(t *testing.T) {
	home := t.TempDir()
	path := filepath.Join(home, "closed.jsonl")
	now := time.Now().UTC()
	at := now.Add(-time.Hour)
	line := fmt.Sprintf(`{"type":"message","id":"fixture","timestamp":%q,"message":{"role":"assistant","provider":"claude-bridge","stopReason":"stop","content":[{"type":"text","text":"Synthetic answer"}]}}`+"\n", stamp(at))
	if err := os.WriteFile(path, []byte(line), 0600); err != nil {
		t.Fatal(err)
	}
	session := nativeSession{state: "readable", path: path, changedAt: stamp(at)}
	facts := newSnapshotFacts(t.Context()).sessions
	if !recentClaudeUse(t.Context(), now, nil, []nativeSession{session}, home, os.Geteuid(), facts) {
		t.Fatal("recent Claude answer in a closed history was not counted")
	}
}

func TestClaudeEndSnapshotOptInAndPause(t *testing.T) {
	cfg, home := cloneFixture(t)
	controller := newConversationController(t.Context(), cfg, nil, nil, nil)
	reads := 0
	allowed := true
	controller.claudeEnd = &claudeEndObservation{
		read: func(context.Context) claudeEnd {
			reads++
			return claudeEnd{"dated", "2027-03-11"}
		},
		allowed: func() bool { return allowed },
		changed: func() {},
		now:     time.Now,
	}
	h := snapshotHandlerWithController(cfg, func(*http.Request) bool { return true }, func(transport.Config) Discovery {
		return DiscoverFixtureRoot(home, cfg.UID)
	}, observeNativeSessions, home, unknownGitHub, nil, controller)
	read := func(value string, want bool) {
		t.Helper()
		w := httptest.NewRecorder()
		r := httptest.NewRequest(http.MethodGet, "http://unix"+SnapshotPath, nil)
		r.RequestURI = SnapshotPath
		r.Header.Set(claudeEndHeader, value)
		h.ServeHTTP(w, r)
		if w.Code != http.StatusOK || strings.Contains(w.Body.String(), "claude_sign_in_end") != want || (want && !strings.Contains(w.Body.String(), `"last_sure_day":"2027-03-11"`)) {
			t.Fatalf("snapshot: %d %s", w.Code, w.Body)
		}
	}
	read("", false)
	read("2", false)
	if reads != 0 {
		t.Fatal("legacy snapshot started a native probe")
	}
	read("1", true)
	read("1", true)
	allowed = false
	read("1", false)
	if reads != 1 {
		t.Fatal("repeated or paused snapshots started another native probe")
	}
}

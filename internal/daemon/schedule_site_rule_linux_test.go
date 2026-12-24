//go:build linux

package daemon

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

func TestSiteRuleScheduleAdmissionRechecksAfterModelValidation(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Check notes each Monday", heldA)
	cur := h.current(c, id)
	c.wakeWork.Wait()
	var observations atomic.Uint32
	c.siteRules = func() (siterules.Snapshot, error) {
		if observations.Add(1) > 1 {
			return testScheduleRule(0), nil
		}
		return testScheduleRule(20), nil
	}
	if status, reply := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check notes", nil)); status != 409 || errCode(reply) != siterules.CapabilityOff {
		t.Fatalf("schedule was admitted against an obsolete rule: %d %v", status, reply)
	}
}

func testScheduleRule(limit int) siterules.Snapshot {
	return siterules.Snapshot{Revision: 2, Entries: []siterules.Fact{{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.ScheduledRuns}, Value: fmt.Appendf(nil, "%d", limit)}, Source: siterules.FromBrowser}}}
}

func TestSiteRuleScheduleGateUsesAppliedValue(t *testing.T) {
	readSite := func() (siteFacts, error) {
		t.Fatal("origin record read even though rules were published")
		return siteFacts{}, nil
	}
	snapshot := testScheduleRule(4)
	if on, reason, max := scheduleRuleGate(snapshot, nil, readSite); !on || reason != "" || max != 4 {
		t.Fatalf("browser cap: on=%v reason=%s max=%d", on, reason, max)
	}
	snapshot = testScheduleRule(0)
	if on, reason, max := scheduleRuleGate(snapshot, nil, readSite); on || reason != "site_disabled" || max != 0 {
		t.Fatalf("off: on=%v reason=%s max=%d", on, reason, max)
	}
	if on, reason, max := scheduleRuleGate(siterules.Snapshot{}, siterules.ErrUnavailable, readSite); on || reason != "site_rules_unavailable" || max != 0 {
		t.Fatal("untrusted applied facts widened the policy")
	}
}

func TestSiteRuleScheduleGateBeforePublication(t *testing.T) {
	const origin = `{"origin":"https://habitat.example.org","views":false`
	for _, tc := range []struct {
		name, json string
		wantOn     bool
	}{
		{"no origin record", "", true},
		{"no predecessor projection", origin + `}`, true},
		{"legacy positive limit", origin + `,"scheduled_runs":{"enabled":true,"max_active":4}}`, false},
		{"legacy disabled", origin + `,"scheduled_runs":{"enabled":false,"max_active":5}}`, false},
		{"out of range limit", origin + `,"scheduled_runs":{"enabled":true,"max_active":500}}`, false},
		{"null payload", origin + `,"scheduled_runs":null}`, false},
		{"broken JSON", origin + `,"scheduled_runs":`, false},
		{"invalid origin schema", origin + `,"scheduled_runs":{},"unknown":true}`, false},
		{"untrusted origin path", "", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			readSite := func() (siteFacts, error) {
				switch tc.name {
				case "no origin record":
					return siteFacts{}, core.ErrOperatorFileMissing
				case "untrusted origin path":
					dir := t.TempDir()
					if err := os.Chmod(dir, 0o770); err != nil {
						t.Fatal(err)
					}
					return loadSite(filepath.Join(dir, "site-origin.json"))
				default:
					return parseSite([]byte(tc.json))
				}
			}
			missing := fmt.Errorf("%w: %w", siterules.ErrUnavailable, core.ErrOperatorFileMissing)
			on, reason, max := scheduleRuleGate(siterules.Snapshot{}, missing, readSite)
			wantReason, wantMax := "site_rules_unavailable", 0
			if tc.wantOn {
				wantReason, wantMax = "", siterules.DefaultScheduleLimit
			}
			if on != tc.wantOn || reason != wantReason || max != wantMax {
				t.Fatalf("on=%v reason=%q max=%d; want on=%v reason=%q max=%d", on, reason, max, tc.wantOn, wantReason, wantMax)
			}
		})
	}
}

func TestSiteSchedulePauseBetweenReservedRuns(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	var cap atomic.Int32
	cap.Store(2)
	read := func() (siterules.Snapshot, error) {
		snap := testScheduleRule(int(cap.Load()))
		snap.Entries[0].Source = siterules.Declared
		return snap, nil
	}
	base := time.Date(2026, 11, 21, 2, 0, 0, 0, time.UTC)
	var clock atomic.Int64
	clock.Store(base.Unix())
	now := func() time.Time { return time.Unix(clock.Load(), 0).UTC() }
	c.siteRules, c.wakeClock = read, now
	id := h.create(c)
	h.converse(c, id, "Review the notes daily", heldA)
	cur := h.current(c, id)
	for _, name := range []string{"Atlas", "Nova"} {
		if code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON(name, map[string]any{"every": "daily", "zone": "UTC", "on": nil, "time": "03:00"})); code != 200 {
			t.Fatalf("create: %d %v", code, out)
		}
	}
	const agent = "pi:00000000-0000-4000-8000-000000000009"
	starts := 0
	c.scheduleStart = func(schedule, scheduleRun) (string, string) {
		starts++
		cap.Store(0) // Both are due, but only the first started before pause.
		return agent, ""
	}
	c.runOutcomeOf = func(string) (string, string, string) { return "done", "", stamp(now()) }
	clock.Store(base.Add(70 * time.Minute).Unix())
	if fired := c.processDueSchedules(context.Background()); fired != 1 || starts != 1 {
		t.Fatalf("fired=%d starts=%d", fired, starts)
	}
	if n := c.processDueSchedules(context.Background()); n != 0 {
		t.Fatalf("new runs while off: %d", n)
	}
	var finished, skipped int
	for _, s := range h.storedSchedules() {
		if s.State != "active" || len(s.Runs) != 1 {
			t.Fatalf("paused publication changed a schedule: %+v", s)
		}
		r := s.Runs[0]
		if r.State == "done" && r.AgentID == agent {
			finished++
		}
		if r.State == "skipped" && r.Reason == "site_disabled" {
			skipped++
		}
	}
	if finished != 1 || skipped != 1 {
		t.Fatalf("finished=%d skipped=%d", finished, skipped)
	}
	// The shared timer still delivers a one-off wake while schedules are off.
	if err := changeWakes(h.root, now(), func(v *wakesFile) (bool, error) {
		id, _ := newWakeID()
		v.Wakes = append(v.Wakes, scheduledWake{ID: id, AgentID: "pi:" + heldA, At: stamp(now().Add(-time.Minute)), Note: "Check the notes", SetBy: "agent", SetAt: stamp(base), Status: "pending"})
		return true, nil
	}); err != nil {
		t.Fatal(err)
	}
	c.wakeDeliver = func(scheduledWake, int64) (string, bool) { return "", false }
	if n, _ := c.processDueWakes(context.Background()); n != 1 {
		t.Fatalf("one-off wakes fired: %d", n)
	}
	stop()
	c, stopRestored := h.daemon()
	defer stopRestored()
	c.siteRules, c.wakeClock = read, now
	c.scheduleStart = func(schedule, scheduleRun) (string, string) { starts++; return agent, "" }
	if n := c.processDueSchedules(context.Background()); n != 0 {
		t.Fatalf("started while off after restart: %d", n)
	}
	cap.Store(1) // Lower limit doesn't evict or stop existing active schedules.
	if n := c.processDueSchedules(context.Background()); n != 0 {
		t.Fatalf("duplicate at restoration: %d", n)
	}
	clock.Store(base.Add(25*time.Hour + 10*time.Minute).Unix())
	if n := c.processDueSchedules(context.Background()); n != 2 || starts != 3 {
		t.Fatalf("over-cap existing schedules did not resume: %d, starts %d", n, starts)
	}
	if n := c.processDueSchedules(context.Background()); n != 0 {
		t.Fatalf("duplicate on repeated dispatch: %d", n)
	}
}

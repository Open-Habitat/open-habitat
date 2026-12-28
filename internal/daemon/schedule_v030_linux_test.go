//go:build linux

package daemon

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"
)

var scheduleV030Files = []string{"schedules.json", "schedule-fallbacks.json", "schedule-thinking.json"}

// Both fixture directories were written by v0.3.0 (cbe54418a9), not by
// encoding structs from the current branch. Keep these records unchanged:
// equality to the old writer's output also exercises its strict read contract.
func TestScheduleV030OrdinaryRunRoundTrip(t *testing.T) {
	h := newHeldHarness(t)
	dir := filepath.Join(h.root, ".local", "state", "open-habitat")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	for _, name := range scheduleV030Files {
		b, err := os.ReadFile(filepath.Join("testdata/schedule-v030/before", name))
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, name), b, 0600); err != nil {
			t.Fatal(err)
		}
	}
	replayScheduleV030(t, h)
	for _, name := range scheduleV030Files {
		want, err := os.ReadFile(filepath.Join("testdata/schedule-v030/after", name))
		if err != nil {
			t.Fatal(err)
		}
		got, err := os.ReadFile(filepath.Join(dir, name))
		if err != nil {
			t.Fatal(err)
		}
		if !bytes.Equal(got, want) {
			t.Errorf("%s: ordinary schedule write differs from v0.3.0\nwant %s\n got %s", name, want, got)
		}
	}
}

func replayScheduleV030(t *testing.T, h *heldHarness) {
	t.Helper()
	const id = "sch_0000000000000017"
	prevAgent := "pi:00000000-0000-4000-8000-000000000001"
	c, stop := h.daemon()
	defer stop()
	now := time.Date(2026, 12, 4, 9, 5, 0, 0, time.UTC)
	c.wakeClock = func() time.Time { return now }
	fake := &fakeRuns{sequence: 1}
	c.scheduleStart = fake.start
	c.runOutcomeOf = func(agent string) (string, string, string) {
		if agent == prevAgent {
			t.Fatalf("already settled conversation checked again: %s", agent)
		}
		return "done", "", stamp(now)
	}
	if n := c.processDueSchedules(context.Background()); n != 1 {
		t.Fatalf("v0.3.0 schedule fired %d times, want one", n)
	}
	c.settleRuns()
	next := h.storedSchedules()[0].NextAt
	if _, status, code := c.runNow(id, "person"); status != 0 {
		t.Fatalf("run now: %d %s", status, code)
	}
	c.settleRuns()
	s := h.storedSchedules()[0]
	if len(fake.started) != 2 || s.NextAt != next || s.RunCount != 3 || len(s.Runs) != 4 {
		t.Fatalf("ordinary due and manual runs: %d starts, schedule %+v", len(fake.started), s)
	}
	for i, trigger := range []string{"schedule", "person"} {
		r := s.Runs[len(s.Runs)-2+i]
		if r.State != "done" || r.Trigger != trigger || r.AgentID == "" || r.AgentID == prevAgent {
			t.Fatalf("%s run did not finish in a fresh conversation: %+v", trigger, r)
		}
		prevAgent = r.AgentID
	}
}

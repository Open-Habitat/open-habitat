//go:build linux

package daemon

import (
	"encoding/json"
	"sync/atomic"
	"testing"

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
	c.site = func() (siteFacts, error) {
		return siteFacts{ScheduledRunsOff: observations.Add(1) > 1}, nil
	}
	if status, reply := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check notes", nil)); status != 409 || errCode(reply) != "site_disabled" {
		t.Fatalf("schedule was admitted against an obsolete rule: %d %v", status, reply)
	}
}

func TestSiteRuleScheduleGateUsesAppliedValue(t *testing.T) {
	snapshot := siterules.Snapshot{Revision: 2, Entries: []siterules.Fact{{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.ScheduledRuns}, Value: json.RawMessage(`4`)}, Source: siterules.FromBrowser}}}
	if on, reason, max := scheduleRuleGate(snapshot, nil); !on || reason != "" || max != 4 {
		t.Fatalf("browser cap: on=%v reason=%s max=%d", on, reason, max)
	}
	snapshot.Entries[0].Value = json.RawMessage(`0`)
	if on, reason, _ := scheduleRuleGate(snapshot, nil); on || reason != "site_disabled" {
		t.Fatalf("off: on=%v reason=%s", on, reason)
	}
	if on, _, _ := scheduleRuleGate(siterules.Snapshot{}, siterules.ErrUnavailable); on {
		t.Fatal("untrusted applied facts widened the policy")
	}
}

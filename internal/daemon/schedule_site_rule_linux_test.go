//go:build linux

package daemon

import (
	"encoding/json"
	"testing"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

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

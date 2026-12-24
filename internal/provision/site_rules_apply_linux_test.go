//go:build linux

package provision

import (
	"encoding/json"
	"errors"
	"os"
	"slices"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
	"golang.org/x/sys/unix"
)

// An upgrade publishes no rules, so the record of an earlier release waits for
// host apply. That is told apart from a record nobody can vouch for.
func TestSiteRulesSayWhenHostApplyIsNeeded(t *testing.T) {
	s, lock := ruleStoreFixture(t)
	defer unix.Close(lockRules(t, lock, s.owner))
	if _, err := s.list(); !errors.Is(err, siterules.ErrApplyRequired) {
		t.Fatalf("never applied: %v", err)
	}
	empty := siterules.EmptyDeclarations()
	if err := s.publish(t.Context(), empty); err != nil {
		t.Fatal(err)
	}
	if _, err := s.list(); err != nil {
		t.Fatal(err)
	}
	var earlier siterules.Snapshot
	if err := json.Unmarshal(readRuleSnapshot(t, s, 1), &earlier); err != nil {
		t.Fatal(err)
	}
	earlier.Entries = slices.DeleteFunc(earlier.Entries, func(f siterules.Fact) bool {
		return f.ID == siterules.ExperimentSet || f.ID == siterules.MicrosoftMaxLevel
	})
	write := func(b []byte) {
		t.Helper()
		if err := os.WriteFile(s.publicPath, b, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write(marshal(earlier))
	if _, err := s.list(); !errors.Is(err, siterules.ErrApplyRequired) {
		t.Fatalf("earlier catalog: %v", err)
	}
	edit := siterules.Edit{Revision: 1, Key: siterules.Key{For: siterules.Everyone, ID: siterules.ScheduledRuns}, Value: json.RawMessage(`0`)}
	if _, err := s.editRule(t.Context(), edit, "42", time.Now()); !errors.Is(err, siterules.ErrApplyRequired) {
		t.Fatalf("edit before apply: %v", err)
	}
	if err := s.publish(t.Context(), empty); err != nil {
		t.Fatal(err)
	}
	if _, err := s.list(); err != nil {
		t.Fatalf("after apply: %v", err)
	}
	// A valid snapshot of another revision is not something apply repairs.
	earlier.Revision = 9
	write(marshal(earlier))
	if _, err := s.list(); err == nil || errors.Is(err, siterules.ErrApplyRequired) {
		t.Fatalf("mismatched snapshot: %v", err)
	}
}

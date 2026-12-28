//go:build linux

package daemon

import (
	"context"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestContinuedScheduleRecoversPreparationWithoutSending(t *testing.T) {
	for _, tc := range []struct{ name, wantState string }{
		{"intent_only", "writer_uncertain"},
		{"checkpoint_written", "condensed"},
		{"torn_checkpoint", "writer_uncertain"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			home := t.TempDir()
			scheduleAdmissionTestHome(t, home)
			v := readScheduleTestFile(t, home)
			s := &v.Schedules[0]
			r := &s.Runs[1]
			a, err := reserveScheduleAdmission()
			if err != nil {
				t.Fatal(err)
			}
			a.ExpiresAt = stamp(parseStamp(r.DueAt).Add(24 * time.Hour))
			a.latest().Memory = &scheduleMemoryResult{State: "preparing"}
			r.Admission = a
			if err := saveSchedules(home, v); err != nil {
				t.Fatal(err)
			}
			ledger := spanMessage(t, "earlier", "", "user", "", "Earlier", nil)
			if tc.name != "intent_only" {
				cut := spanRecord(t, "saved-note", "earlier", "compaction", map[string]any{
					"summary": "The synthetic note.", "firstKeptEntryId": "saved-note", "tokensBefore": 80000,
					"details": map[string]any{"kind": "oh-schedule-memory", "schema_version": 1, "occurrence": a.ID,
						"writer": "openai/fixture", "reason": "kept_less_than_three_days", "shortTail": true, "limit": map[string]string{"kind": "cost"}},
					"usage": map[string]int{"input": 40, "output": 2, "totalTokens": 42},
				})
				if tc.name == "torn_checkpoint" {
					cut = strings.TrimSuffix(cut, "\n")
				}
				ledger += cut
			}
			writeScheduleSpanLedger(t, home, filepath.Join(home, "src", "synthetic"), r.AgentID, ledger)
			// No runtime is available: the restart can recover the note
			// receipt from disk, never send a prompt or regenerate a note.
			if !scheduleTestRestart(home).startContinuedRun(context.Background(), *s, *r) {
				t.Fatal("preparation was not recovered")
			}
			run := readScheduleTestFile(t, home).Schedules[0].Runs[1]
			attempt := run.Admission.latest()
			if run.State != "failed" || run.Reason != "interrupted" || attempt.DispatchAt != "" || attempt.Start != "" || attempt.Memory.State != tc.wantState {
				t.Fatalf("restart confused preparation and dispatch: %+v %+v", run, attempt.Memory)
			}
			if tc.wantState == "condensed" && (attempt.Memory.Checkpoint != "saved-note" || !attempt.Memory.ShortTail || attempt.Memory.Usage == nil || attempt.Memory.Usage.TotalTokens != 42) {
				t.Fatalf("missing published note evidence: %+v", attempt.Memory)
			}
		})
	}
}

package daemon

import (
	"os"
	"path/filepath"
	"testing"
)

func TestRecordScheduleV030(t *testing.T) {
	h := newHeldHarness(t)
	model, backup := "openai-codex/workshop-primary", "openai-codex/workshop-fallback"
	s := schedule{ID: "sch_0000000000000017", Name: "Workshop report", WorkspaceID: h.workspace, Prompt: "Check the wheel on the stand.",
		Every: "daily", Time: "09:00", Zone: "Etc/UTC", Notify: "attention", State: "active", New: true,
		Model: model, Thinking: "high", FallbackModel: backup, FallbackThinking: "low",
		CreatedBy: scheduleChange{At: "2026-12-01T08:00:00Z", What: "created"}, NextAt: "2026-12-03T09:00:00Z", RunCount: 1,
		Runs: []scheduleRun{{N: 1, DueAt: "2026-12-02T09:00:00Z", StartedAt: "2026-12-02T09:01:00Z", EndedAt: "2026-12-02T09:02:00Z", State: "done", Trigger: "schedule", AgentID: "pi:00000000-0000-4000-8000-000000000001", Model: &model, FallbackModel: &backup, FallbackReason: "provider_rate_limit"}},
	}
	if err := saveSchedules(h.root, schedulesFile{Schedules: []schedule{s}}); err != nil {
		t.Fatal(err)
	}
	copyPhase := func(phase string) {
		target := filepath.Join("testdata/schedule-v030", phase)
		if err := os.MkdirAll(target, 0755); err != nil {
			t.Fatal(err)
		}
		for _, name := range scheduleV030Files {
			b, err := os.ReadFile(filepath.Join(h.root, ".local/state/open-habitat", name))
			if err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(target, name), b, 0644); err != nil {
				t.Fatal(err)
			}
		}
	}
	copyPhase("before")
	replayScheduleV030(t, h)
	copyPhase("after")
	if _, err := readSchedules(h.root); err != nil {
		t.Fatalf("v0.3.0 cannot read its own fixture: %v", err)
	}
}

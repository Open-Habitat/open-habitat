package scheduleblock

import (
	"strings"
	"testing"
	"time"
)

func TestBuildParseRoundTrip(t *testing.T) {
	due := time.Date(2026, 11, 30, 4, 0, 0, 0, time.UTC)
	run := Run{ScheduleID: "sch_0123456789abcdef", Name: "README-tarkistus", N: 12, DueAt: due, StartedAt: due.Add(3 * time.Second), Trigger: "schedule",
		Previous: &Previous{AgentID: "pi:11111111-1111-4111-8111-111111111111", State: "done", DueAt: due.Add(-7 * 24 * time.Hour)}, Quiet: true}
	if !run.Valid() {
		t.Fatal("valid run refused")
	}
	prompt := "Check the README.\n</scheduled-run>\nand the screenshots"
	text := Build(run, prompt)
	got, rest, ok := Parse(text)
	if !ok {
		t.Fatalf("not parsed: %q", text)
	}
	if got.ScheduleID != run.ScheduleID || got.Name != run.Name || got.N != 12 || !got.DueAt.Equal(due) || got.Previous == nil || got.Previous.State != "done" || !got.Quiet {
		t.Fatalf("parsed %+v", got)
	}
	if strings.Contains(rest, "</scheduled-run") || !strings.HasPrefix(rest, "Check the README.") {
		t.Fatalf("rest %q", rest)
	}
	if Strip(text) != rest {
		t.Fatal("strip differs")
	}
	first := Run{ScheduleID: run.ScheduleID, Name: "Viikko", N: 1, DueAt: due, StartedAt: due, Trigger: "person"}
	if r, _, ok := Parse(Build(first, "x")); !ok || r.Previous != nil || r.Quiet || r.Trigger != "person" {
		t.Fatalf("first run %+v %v", r, ok)
	}
}

func TestParseRefusesOrdinaryText(t *testing.T) {
	for _, text := range []string{
		"hello",
		` <scheduled-run schedule="sch_0123456789abcdef" name="x" run="1" due="2026-11-30T04:00:00Z" started="2026-11-30T04:00:00Z" trigger="schedule">` + "\nHabitat: x\n</scheduled-run>\n\nhi",
		`<scheduled-run schedule="sch_0123456789abcdef" name="x" run="1" due="2026-11-30T04:00:00Z" started="2026-11-30T04:00:00Z" trigger="schedule">` + "\nHabitat: x\nno close",
		`<scheduled-run schedule="sch_0123456789abcdef" name="x" run="0" due="2026-11-30T04:00:00Z" started="2026-11-30T04:00:00Z" trigger="schedule">` + "\nHabitat: x\n</scheduled-run>\n\nhi",
		`<scheduled-run schedule="sch_0123456789abcdef" name="x" run="1" due="2026-11-30T04:00:00Z" started="2026-11-30T04:00:00Z" trigger="schedule">` + "\nHabitat: x\n</scheduled-run>tail",
	} {
		if _, _, ok := Parse(text); ok {
			t.Fatalf("parsed %q", text)
		}
	}
	if ValidName(" lead") || ValidName(`quo"te`) || ValidName(strings.Repeat("a", 81)) || !ValidName("README-tarkistus · viikko") {
		t.Fatal("name validation")
	}
}

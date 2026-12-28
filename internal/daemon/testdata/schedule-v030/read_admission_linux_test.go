//go:build linux

// Copy into internal/daemon of v0.3.0 to exercise the actual strict reader,
// not a reconstruction of its JSON types.
package daemon

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"
)

func TestScheduleAdmissionV030Reader(t *testing.T) {
	home := os.Getenv("OH_SCHEDULE_COMPAT_HOME")
	if home == "" {
		t.Skip("compatibility probe needs a synthetic home")
	}
	path := filepath.Join(home, ".local", "state", "open-habitat", "schedules.json")
	before, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	v, err := readSchedules(home)
	switch os.Getenv("OH_SCHEDULE_COMPAT_MODE") {
	case "read":
		if err != nil || v.SchemaVersion != 1 || len(v.Schedules) != 1 || len(v.Schedules[0].Runs) != 4 {
			t.Fatalf("old reader rejected v1 dispatch fixtures: %+v %v", v, err)
		}
		if err := saveSchedules(home, v); err != nil {
			t.Fatalf("downgraded writer: %v", err)
		}
	case "refuse":
		if err == nil {
			t.Fatal("v0.3.0 read a versioned admission file")
		}
		c := ConversationController{home: home}
		if got := c.processDueSchedules(t.Context()); got != 0 {
			t.Fatalf("v0.3.0 dispatched %d runs from a versioned admission file", got)
		}
	default:
		t.Fatal("expected read or refuse")
	}
	after, err := os.ReadFile(path)
	if err != nil || !bytes.Equal(before, after) {
		t.Fatalf("old daemon changed the schedule bytes: %v", err)
	}
}

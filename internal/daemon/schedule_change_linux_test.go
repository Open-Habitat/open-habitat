//go:build linux

package daemon

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestScheduleChangeReadbackFollowsLeaf(t *testing.T) {
	path := filepath.Join(t.TempDir(), "history.jsonl")
	key := "22222222-2222-4222-8222-222222222222"
	fact := scheduleChangeFact{Action: "created", ScheduleID: "sch_0000000000000001", Name: "Check", WorkspaceID: "ws_0123456789abcdef", Every: "daily", Time: "06:00", Zone: "UTC"}
	record, _ := json.Marshal(map[string]any{"type": "custom", "id": "change1", "parentId": nil, "customType": scheduleChangeType, "data": scheduleChangeRecord{ID: key, Fact: fact}})
	for _, tc := range []struct {
		leaf string
		want bool
	}{
		{`{"type":"message","id":"leaf1","parentId":"change1"}`, true},
		{`{"type":"message","id":"leaf1","parentId":null}`, false},
	} {
		data := append(append([]byte(nil), record...), '\n')
		data = append(data, []byte(tc.leaf+"\n")...)
		if err := os.WriteFile(path, data, 0600); err != nil {
			t.Fatal(err)
		}
		if got := scheduleChangeRecorded(path, os.Geteuid(), key); got != tc.want {
			t.Fatalf("leaf %s: %v", tc.leaf, got)
		}
	}
}

func TestScheduleChangesUseNativeHistoryWithoutToolOutput(t *testing.T) {
	h := newHeldHarness(t)
	if err := os.WriteFile(filepath.Join(h.root, "background"), []byte("1"), 0600); err != nil {
		t.Fatal(err)
	}
	c, stop := h.daemon()
	defer stop()
	h.scheduledRunsOn(true)
	id := h.create(c)
	h.converse(c, id, "Set up recurring work", heldA)
	cur := h.current(c, id)
	key := "22222222-2222-4222-8222-222222222222"
	body := scheduleBodyJSON("Weekly check", map[string]any{"idempotency_key": key})
	code, out := h.agentSchedule(c, "POST", "", cur, body)
	if code != 200 || out["history_recorded"] != true {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	source, err := c.noticeSource(id)
	if err != nil || source == nil {
		t.Fatalf("source: %v", err)
	}
	changes := func() []historyEntry {
		t.Helper()
		s := readNativeRetaining(source.path, c.cfg.UID, func(_ string, project func() historyEntry) (historyEntry, bool) {
			e := project()
			return e, e.ScheduleChange != nil
		})
		if s.state != "readable" {
			t.Fatalf("history: %s", s.state)
		}
		return s.entries
	}
	if code, out = h.agentSchedule(c, "POST", "", cur, body); code != 200 || out["replayed"] != true {
		t.Fatalf("replay: %d %v", code, out)
	}
	if len(changes()) != 1 {
		t.Fatal("replay duplicated the line")
	}
	for _, step := range []struct{ method, body, action string }{
		{"PATCH", `{"name":"Updated check"}`, "updated"},
		{"PATCH", `{"state":"paused"}`, "paused"},
		{"PATCH", `{"state":"active"}`, "resumed"},
		{"DELETE", "", "deleted"},
	} {
		code, out = h.agentSchedule(c, step.method, "/"+schID, cur, step.body)
		if code != 200 || out["history_recorded"] != true {
			t.Fatalf("%s: %d %v", step.action, code, out)
		}
		rows := changes()
		last := rows[len(rows)-1]
		if last.ScheduleChange.Action != step.action || last.ScheduleChange.ScheduleID != schID {
			t.Fatalf("line: %+v", last)
		}
		b, _ := json.Marshal(last.ScheduleChange)
		validateAgainstSchema(t, "history.schema.json", "scheduleChange", b)
	}
	if len(changes()) != 5 {
		t.Fatalf("changes: %d", len(changes()))
	}
	// An acknowledged but unwritten bridge result is not persistence proof.
	if err := os.WriteFile(filepath.Join(h.root, "schedule-history-fail"), []byte("1"), 0600); err != nil {
		t.Fatal(err)
	}
	code, out = h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Another check", nil))
	if code != 200 || out["history_recorded"] != false || out["schedule"] == nil {
		t.Fatalf("unwritten: %d %v", code, out)
	}
	b, _ := json.Marshal(out)
	validateAgainstSchema(t, "agent-schedule.schema.json", "", b)
	if len(changes()) != 5 {
		t.Fatal("unwritten change appeared in history")
	}
}

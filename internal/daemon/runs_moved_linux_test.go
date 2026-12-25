//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"testing"
	"time"
)

func TestRunsMovedHistoryAndBranchClearing(t *testing.T) {
	const moved = "01m521vczarx5bkx086n64t1t2"
	const kept = "01m53wnktnxb4w2xgdd79a66de"
	const dest = "pi:22222222-2222-4222-8222-222222222222"
	raw := json.RawMessage(`{"type":"custom_message","id":"m1","parentId":"u1","timestamp":"2026-12-25T10:00:00Z","customType":"oh-runs-moved","display":true,"content":"[Open Habitat] moved","details":{"schema_version":1,"id":"line1","to":"` + dest + `","to_title":"Next phase","runs":[{"run_id":"` + moved + `","title":"Worker"}],"stopped_processes":[{"id":"proc_aaaa","startTime":100}]}}`)
	entry := nativeBlocks(nativeEntry{ID: "m1", Type: "custom_message", Timestamp: "2026-12-25T10:00:00Z", Raw: raw})
	if entry.RunsMoved == nil || entry.RunsMoved.To != dest || entry.RunsMoved.ToTitle != "Next phase" || len(entry.RunsMoved.Runs) != 1 || entry.RunsMoved.Runs[0].RunID != moved || entry.RunsMoved.Runs[0].Title != "Worker" {
		t.Fatalf("projection: %+v", entry.RunsMoved)
	}
	wire, _ := json.Marshal(nativeEntryPayload(entry))
	if !strings.Contains(string(wire), `"runs_moved"`) || strings.Contains(string(wire), "stopped_processes") || strings.Contains(string(wire), "line1") {
		t.Fatalf("wire: %s", wire)
	}

	start := func(id, command string, at int64) string {
		b, _ := json.Marshal(map[string]any{"type": "message", "id": id, "parentId": nil, "message": map[string]any{"role": "toolResult", "toolName": "process", "content": []any{}, "details": map[string]any{"action": "start", "process": map[string]any{"id": "proc_aaaa", "name": "wait", "command": command, "startTime": at}, "notify": map[string]string{"onSuccess": "turn", "onFailure": "turn"}}}})
		return string(b) + "\n"
	}
	header := `{"type":"session","version":3,"id":"11111111-1111-4111-8111-111111111111","cwd":"/synthetic"}` + "\n"
	line := string(raw) + "\n"
	// A stopped wait is cleared by its exact process instance.
	scan := scanBranch([]byte(header + start("a", "taskfleet run wait "+moved, 100) + line))
	if len(scan.open) != 0 {
		t.Fatalf("stopped wait stayed open: %+v", scan.open)
	}
	// A literal wait for moved runs is cleared too when no process instance was named.
	raw2 := json.RawMessage(`{"type":"custom_message","id":"m2","parentId":"a","timestamp":"2026-12-25T10:00:01Z","customType":"oh-runs-moved","display":true,"content":"moved","details":{"schema_version":1,"id":"line2","to":"` + dest + `","runs":[{"run_id":"` + moved + `"}]}}`)
	scan = scanBranch([]byte(header + start("a", "taskfleet run wait "+moved, 200) + string(raw2) + "\n"))
	if len(scan.open) != 0 {
		t.Fatalf("moved wait stayed open: %+v", scan.open)
	}
	// A mixed wait for a run that stayed is not cleared by a moved-run line.
	scan = scanBranch([]byte(header + start("a", "taskfleet run wait "+moved+" "+kept, 300) + string(raw2) + "\n"))
	if len(scan.open) != 1 || scan.open[0].ID != "proc_aaaa" {
		t.Fatalf("mixed wait cleared: %+v", scan.open)
	}
}

func heldTakeOver(t *testing.T, c *ConversationController, dest string, ids ...string) (map[string]any, []oldWaitCleanup) {
	t.Helper()
	c.mu.Lock()
	s := c.sessions[dest]
	q := agentConversationQuery{id: "pi:" + dest, workspace: s.workspace, current: true, generation: s.rpc.processGeneration}
	c.mu.Unlock()
	reply, status, code := c.takeOverRuns(context.Background(), q, ids, false)
	if status != 0 {
		t.Fatalf("takeover refused: %d %q", status, code)
	}
	if reply["applied"] != true {
		t.Fatalf("takeover not applied: %+v", reply)
	}
	var cleanups []oldWaitCleanup
	if raw, ok := reply["old_waits"]; ok {
		b, _ := json.Marshal(raw)
		if err := json.Unmarshal(b, &cleanups); err != nil {
			t.Fatalf("old_waits: %v (%s)", err, b)
		}
	}
	return reply, cleanups
}

func heldNativeText(c *ConversationController, id string) string {
	path := c.nativePathForQuestion(id)
	if path == "" {
		return ""
	}
	b, _ := os.ReadFile(path)
	return string(b)
}

func nativeRunsMovedRecords(t *testing.T, c *ConversationController, id string) []map[string]any {
	t.Helper()
	path := c.nativePathForQuestion(id)
	if path == "" {
		return nil
	}
	b, err := os.ReadFile(path)
	if err != nil {
		return nil
	}
	var out []map[string]any
	for _, line := range strings.Split(strings.TrimSpace(string(b)), "\n") {
		var rec map[string]any
		if json.Unmarshal([]byte(line), &rec) != nil {
			continue
		}
		if rec["type"] == "custom_message" && rec["customType"] == "oh-runs-moved" {
			out = append(out, rec)
		}
	}
	return out
}

func nativeHistoryHasText(c *ConversationController, id, want string) bool {
	path := c.nativePathForQuestion(id)
	if path == "" {
		return false
	}
	b, err := os.ReadFile(path)
	if err != nil {
		return false
	}
	for _, line := range strings.Split(strings.TrimSpace(string(b)), "\n") {
		var rec struct {
			Message struct {
				Role    string `json:"role"`
				Content any    `json:"content"`
			} `json:"message"`
		}
		if json.Unmarshal([]byte(line), &rec) != nil {
			continue
		}
		if rec.Message.Role == "assistant" {
			if text, ok := rec.Message.Content.(string); ok && strings.Contains(text, want) {
				return true
			}
			if blocks, ok := rec.Message.Content.([]any); ok {
				for _, block := range blocks {
					if m, ok := block.(map[string]any); ok && m["type"] == "text" {
						if text, _ := m["text"].(string); strings.Contains(text, want) {
							return true
						}
					}
				}
			}
		}
	}
	return false
}

func requireRunsMovedLine(t *testing.T, c *ConversationController, old, moved, dest string) map[string]any {
	t.Helper()
	records := nativeRunsMovedRecords(t, c, old)
	if len(records) != 1 {
		t.Fatalf("runs-moved lines: %d in %s", len(records), heldNativeText(c, old))
	}
	rec := records[0]
	if rec["display"] != true {
		t.Fatalf("line hidden: %+v", rec)
	}
	content, _ := rec["content"].(string)
	if !strings.Contains(content, moved) {
		t.Fatalf("line content missing run: %q", content)
	}
	details, _ := rec["details"].(map[string]any)
	if details["to"] != "pi:"+dest {
		t.Fatalf("line destination: %+v", details)
	}
	return rec
}

func TestTakeoverStopsMovedWaitLeavesLineAndDoesNotWakeOld(t *testing.T) {
	h := newHeldHarness(t)
	const moved = "01m53wnktnxb4w2xgdd79a66de"
	h.setFile("background", "1")
	c, stop := h.daemon()
	defer stop()
	old := h.create(c)
	h.converse(c, old, "Alku", activityCommand(1))
	h.quiescent(c, old)
	h.setFile("background-for", old)
	h.setFile("background-wait-command", "taskfleet run wait "+moved+" --output json")
	h.taskfleet(old, map[string]string{moved: "running"})
	dest := h.create(c)
	h.converse(c, dest, "Jatka", activityCommand(2))
	h.quiescent(c, dest)

	promptsBefore := len(h.prompts())
	_, cleanups := heldTakeOver(t, c, dest, moved)
	if len(cleanups) != 1 || cleanups[0].ConversationID != "pi:"+old || cleanups[0].Outcome != "stopped" {
		t.Fatalf("old_waits: %+v", cleanups)
	}
	rpc, _ := c.liveQuestionSession(old)
	if rpc == nil {
		t.Fatal("old Pi gone")
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	records, ok := rpc.archiveProcesses(ctx)
	cancel()
	if !ok {
		t.Fatal("old process list unreadable")
	}
	for _, p := range records {
		if archiveProcessLive(p.Status) && p.taskfleetWait {
			t.Fatalf("moved wait still running: %+v", p)
		}
	}
	if got := h.prompts(); len(got) != promptsBefore {
		t.Fatalf("takeover started a turn: %v", got[promptsBefore:])
	}
	requireRunsMovedLine(t, c, old, moved, dest)
	// No wait remains, so the fake wait ending would not start a turn either.
	h.setFile("background-wake-now", "1")
	var reply map[string]any
	ctx, cancel = context.WithTimeout(context.Background(), time.Second)
	_ = rpc.processRequest(ctx, map[string]string{"op": "list"}, &reply)
	cancel()
	time.Sleep(100 * time.Millisecond)
	if got := h.prompts(); len(got) != promptsBefore {
		t.Fatalf("old conversation woke after takeover: %v", got[promptsBefore:])
	}
	if nativeHistoryHasText(c, old, "herätty odotuksesta") {
		t.Fatal("old conversation got a wake turn")
	}
}

func TestTakeoverLeavesMixedWaitAndItStillWakesOld(t *testing.T) {
	h := newHeldHarness(t)
	const moved = "01m53wnktnxb4w2xgdd79a66de"
	const kept = "01m531x6y92ggdqcmb1exzmn00"
	h.setFile("background", "1")
	c, stop := h.daemon()
	defer stop()
	old := h.create(c)
	h.converse(c, old, "Alku", activityCommand(1))
	h.quiescent(c, old)
	h.setFile("background-for", old)
	h.setFile("background-wait-command", "taskfleet run wait "+moved+" "+kept+" --output json")
	h.taskfleet(old, map[string]string{moved: "running", kept: "running"})
	dest := h.create(c)
	h.converse(c, dest, "Jatka", activityCommand(2))
	h.quiescent(c, dest)

	_, cleanups := heldTakeOver(t, c, dest, moved)
	if len(cleanups) != 1 || cleanups[0].Outcome != "none" {
		t.Fatalf("old_waits: %+v", cleanups)
	}
	rpc, _ := c.liveQuestionSession(old)
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	records, ok := rpc.archiveProcesses(ctx)
	cancel()
	if !ok {
		t.Fatal("old process list unreadable")
	}
	found := false
	for _, p := range records {
		if archiveProcessLive(p.Status) && p.taskfleetWait {
			found = true
		}
	}
	if !found {
		t.Fatal("mixed wait was stopped")
	}
	requireRunsMovedLine(t, c, old, moved, dest)
	// The kept run ending still wakes the old conversation through its wait.
	h.setFile("background-wake-now", "1")
	var reply map[string]any
	ctx, cancel = context.WithTimeout(context.Background(), time.Second)
	_ = rpc.processRequest(ctx, map[string]string{"op": "list"}, &reply)
	cancel()
	h.eventually("old conversation woken by kept wait", func() bool {
		return nativeHistoryHasText(c, old, "herätty odotuksesta")
	})
}

func TestTakeoverReportsWaitStopFailureAndStillApplies(t *testing.T) {
	h := newHeldHarness(t)
	const moved = "01m53wnktnxb4w2xgdd79a66de"
	h.setFile("background", "1")
	c, stop := h.daemon()
	defer stop()
	old := h.create(c)
	h.converse(c, old, "Alku", activityCommand(1))
	h.quiescent(c, old)
	h.setFile("background-for", old)
	h.setFile("background-wait-command", "taskfleet run wait "+moved+" --output json")
	h.setFile("background-wait-fail", "1")
	h.taskfleet(old, map[string]string{moved: "running"})
	dest := h.create(c)
	h.converse(c, dest, "Jatka", activityCommand(2))
	h.quiescent(c, dest)

	_, cleanups := heldTakeOver(t, c, dest, moved)
	if len(cleanups) != 1 || cleanups[0].ConversationID != "pi:"+old || cleanups[0].Outcome != "failed" {
		t.Fatalf("old_waits: %+v", cleanups)
	}
	if got, _ := ownerOfRun(t, c, moved); got != dest {
		t.Fatalf("takeover did not apply: %q", got)
	}
	requireRunsMovedLine(t, c, old, moved, dest)
	rpc, _ := c.liveQuestionSession(old)
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	records, ok := rpc.archiveProcesses(ctx)
	cancel()
	if !ok {
		t.Fatal("old process list unreadable")
	}
	found := false
	for _, p := range records {
		if archiveProcessLive(p.Status) && p.taskfleetWait {
			found = true
		}
	}
	if !found {
		t.Fatal("failed wait stop still removed the wait")
	}
}

// ownerOfRun mirrors owner but over the held harness's taskfleet inventory.
func ownerOfRun(t *testing.T, c *ConversationController, id string) (string, bool) {
	t.Helper()
	runs, ok := listTaskfleetRuns(context.Background(), c.home)
	if !ok {
		t.Fatal("inventory unreadable")
	}
	for _, r := range runs {
		if r.ID != id {
			continue
		}
		return r.ownerSession(), true
	}
	return "", false
}

func TestTakeoverReportsUnknownWaitRunsAndUnreadableWaits(t *testing.T) {
	const moved = "01m53wnktnxb4w2xgdd79a66de"
	const unknownRun = "01m531x6y92ggdqcmb1exzmn99"
	for _, tc := range []struct {
		name    string
		command string
		setup   func(*heldHarness, string)
	}{
		{"wait run not in inventory", "taskfleet run wait " + unknownRun + " --output json", nil},
		{"wait inventory unreadable", "taskfleet run wait " + moved + " --output json", func(h *heldHarness, old string) {
			h.setFile("background-state", "unknown")
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := newHeldHarness(t)
			h.setFile("background", "1")
			c, stop := h.daemon()
			defer stop()
			old := h.create(c)
			h.converse(c, old, "Alku", activityCommand(1))
			h.quiescent(c, old)
			h.setFile("background-for", old)
			h.setFile("background-wait-command", tc.command)
			h.taskfleet(old, map[string]string{moved: "running"})
			dest := h.create(c)
			h.converse(c, dest, "Jatka", activityCommand(2))
			h.quiescent(c, dest)
			if tc.setup != nil {
				tc.setup(h, old)
			}
			_, cleanups := heldTakeOver(t, c, dest, moved)
			if len(cleanups) != 1 || cleanups[0].ConversationID != "pi:"+old || cleanups[0].Outcome != "unknown" {
				t.Fatalf("old_waits: %+v", cleanups)
			}
			if got, _ := ownerOfRun(t, c, moved); got != dest {
				t.Fatalf("takeover did not apply: %q", got)
			}
			requireRunsMovedLine(t, c, old, moved, dest)
		})
	}
}

func TestTakeoverWritesLineNativelyWhenOldPiIsStopped(t *testing.T) {
	h := newHeldHarness(t)
	const moved = "01m53wnktnxb4w2xgdd79a66de"
	h.setFile("background", "1")
	h.setFile("background-state", "finished")
	c, stop := h.daemon()
	defer stop()
	old := h.create(c)
	h.converse(c, old, "Alku", activityCommand(1))
	h.quiescent(c, old)
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.stop(w, r, old) }, ""); w.Code != 200 {
		t.Fatalf("stop old: %d %s", w.Code, w.Body.String())
	}
	h.eventually("old Pi stopped", func() bool { return h.stopped(c, old) })
	h.taskfleet(old, map[string]string{moved: "running"})
	dest := h.create(c)
	h.converse(c, dest, "Jatka", activityCommand(2))
	h.quiescent(c, dest)
	_, cleanups := heldTakeOver(t, c, dest, moved)
	if len(cleanups) != 1 || cleanups[0].Outcome != "none" {
		t.Fatalf("old_waits: %+v", cleanups)
	}
	requireRunsMovedLine(t, c, old, moved, dest)
	path := c.nativePathForQuestion(old)
	scan, ok := scanBranchFile(path, c.cfg.UID)
	if !ok || scan.activityAt.IsZero() {
		t.Fatalf("line not on active history branch: %+v ok=%v", scan, ok)
	}
	// The next turn still sees the line before its new prompt.
	h.converse(c, old, "Jatka tästä", activityCommand(3))
	requireRunsMovedLine(t, c, old, moved, dest)
}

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
	// The line is bookkeeping, not conversation activity.
	user := `{"type":"message","id":"u1","parentId":null,"timestamp":"2026-12-25T09:00:00Z","message":{"role":"user","content":"hi"}}` + "\n"
	scan = scanBranch([]byte(header + user + line))
	if scan.activityAt.Format(time.RFC3339) != "2026-12-25T09:00:00Z" {
		t.Fatalf("moved line advanced activity to %s", scan.activityAt.Format(time.RFC3339))
	}
}

func TestWaitDecisionRequiresRunToHaveLeftOld(t *testing.T) {
	const old = "11111111-1111-4111-8111-111111111111"
	const dest = "22222222-2222-4222-8222-222222222222"
	const other = "33333333-3333-4333-8333-333333333333"
	const a = "01m521vczarx5bkx086n64t1t2"    // taken from old in this takeover
	const b = "01m53wnktnxb4w2xgdd79a66de"    // stays in old
	const c = "01m53wnktnxb4w2xgdd79a66df"    // another conversation's run
	const u = "01m53wnktnxb4w2xgdd79a66dg"    // unowned run
	const prev = "01m53wnktnxb4w2xgdd79a66dh" // moved from old earlier
	creator := func(id string, who *string) nativeSpinoff {
		r := nativeSpinoff{ID: id, Kind: "spinoff", Status: "running", SourceRepo: "/w", AgentOwner: "taskfleet"}
		if who != nil {
			r.Creator = &struct {
				Harness   string `json:"harness"`
				SessionID string `json:"session_id"`
			}{"pi", *who}
		}
		return r
	}
	oldS, otherS := old, other
	preRuns := []nativeSpinoff{creator(a, &oldS), creator(b, &oldS), creator(c, &otherS), creator(u, nil), creator(prev, &otherS)}
	e := oldWaitOwnership{
		ownerBefore: map[string]string{a: old, b: old, c: other, u: "", prev: other},
		ownerAfter:  map[string]string{a: dest, b: old, c: other, u: "", prev: other},
		previous:    map[string]string{prev: old},
		creator:     map[string]string{a: old, b: old, c: other, u: "", prev: other},
		touched:     map[string]bool{a: true},
	}
	for _, tc := range []struct {
		name    string
		command string
		stop    bool
	}{
		{"moved run", "taskfleet run wait " + a + " --ignore-context-notices", true},
		{"mixed moved and kept", "taskfleet run wait " + a + " " + b, false},
		{"foreign run", "taskfleet run wait " + c, false},
		{"unowned run", "taskfleet run wait " + u, false},
		{"moved and foreign", "taskfleet run wait " + a + " " + c, false},
		{"previously moved plus this takeover", "taskfleet run wait " + prev + " " + a, true},
		{"previously moved alone", "taskfleet run wait " + prev, false},
		{"unknown run", "taskfleet run wait " + "01m53wnktnxb4w2xgdd79a66dj", false},
	} {
		allLeft, stays, known, touched := waitOperandsMoved(tc.command, preRuns, e, old)
		got := known && allLeft && !stays && touched
		if got != tc.stop {
			t.Errorf("%s: stop=%v (allLeft=%v stays=%v known=%v touched=%v), want %v", tc.name, got, allLeft, stays, known, touched, tc.stop)
		}
	}
}

func TestRunsMovedChunksAtTwenty(t *testing.T) {
	runs := make([]runsMovedRun, 21)
	for i := range runs {
		runs[i] = runsMovedRun{RunID: "01m53wnktnxb4w2xgdd79a66d" + string(rune('a'+i%26))}
	}
	chunks := runsMovedChunks(runs)
	if len(chunks) != 2 || len(chunks[0]) != 20 || len(chunks[1]) != 1 || chunks[1][0].RunID != runs[20].RunID {
		t.Fatalf("chunks: %d %+v", len(chunks), chunks)
	}
	if first := runsMovedChunkStops(0, nil); first == nil || len(first) != 0 {
		t.Fatalf("first chunk stops must encode as an array: %#v", first)
	}
	if later := runsMovedChunkStops(1, nil); later == nil || len(later) != 0 {
		t.Fatalf("later chunk stops must encode as an empty array: %#v", later)
	}
	wire, _ := json.Marshal(map[string]any{"stopped_processes": runsMovedChunkStops(1, nil)})
	if strings.Contains(string(wire), "null") {
		t.Fatalf("chunk request sent null stopped_processes: %s", wire)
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
	if len(cleanups) != 1 || cleanups[0].ConversationID != "pi:"+old || cleanups[0].Outcome != "stopped" || !cleanups[0].LineWritten {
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
		if archiveProcessLive(p.Status) && len(taskfleetWaitOperands(p.rawCommand)) > 0 {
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
	h.setFile("background-wait-command", "taskfleet run wait "+moved+" "+kept+" --ignore-context-notices --output json")
	h.taskfleet(old, map[string]string{moved: "running", kept: "running"})
	dest := h.create(c)
	h.converse(c, dest, "Jatka", activityCommand(2))
	h.quiescent(c, dest)

	_, cleanups := heldTakeOver(t, c, dest, moved)
	if len(cleanups) != 1 || cleanups[0].Outcome != "none" || !cleanups[0].LineWritten {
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
		if archiveProcessLive(p.Status) && len(taskfleetWaitOperands(p.rawCommand)) > 0 {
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
	if len(cleanups) != 1 || cleanups[0].ConversationID != "pi:"+old || cleanups[0].Outcome != "failed" || !cleanups[0].LineWritten {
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
		if archiveProcessLive(p.Status) && len(taskfleetWaitOperands(p.rawCommand)) > 0 {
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
		want    string
		setup   func(*heldHarness, string)
	}{
		{"wait run not in inventory", "taskfleet run wait " + unknownRun + " --output json", "unknown", nil},
		{"wait inventory unreadable", "taskfleet run wait " + moved + " --output json", "unknown", func(h *heldHarness, old string) {
			h.setFile("background-state", "unknown")
		}},
		{"shell-expanded wait naming moved run", `taskfleet run wait "$ID" --output json`, "unknown", func(h *heldHarness, old string) {
			h.setFile("background-wait-run-ids", moved)
		}},
		{"shell-expanded wait with unknown run ids", `taskfleet run wait "$ID" --output json`, "unknown", func(h *heldHarness, old string) {
			h.setFile("background-wait-run-ids", "")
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
			if len(cleanups) != 1 || cleanups[0].ConversationID != "pi:"+old || cleanups[0].Outcome != tc.want || !cleanups[0].LineWritten {
				t.Fatalf("old_waits: %+v, want %q", cleanups, tc.want)
			}
			if got, _ := ownerOfRun(t, c, moved); got != dest {
				t.Fatalf("takeover did not apply: %q", got)
			}
			requireRunsMovedLine(t, c, old, moved, dest)
		})
	}
}

func TestTakeoverReportsLineWriteFailure(t *testing.T) {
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
	path := c.nativePathForQuestion(old)
	if path == "" {
		t.Fatal("old history missing")
	}
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	h.taskfleet(old, map[string]string{moved: "running"})
	dest := h.create(c)
	h.converse(c, dest, "Jatka", activityCommand(2))
	h.quiescent(c, dest)
	_, cleanups := heldTakeOver(t, c, dest, moved)
	if len(cleanups) != 1 || cleanups[0].ConversationID != "pi:"+old || cleanups[0].Outcome != "unknown" || cleanups[0].LineWritten {
		t.Fatalf("old_waits: %+v", cleanups)
	}
	if got, _ := ownerOfRun(t, c, moved); got != dest {
		t.Fatalf("takeover did not apply: %q", got)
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
	if len(cleanups) != 1 || cleanups[0].Outcome != "none" || !cleanups[0].LineWritten {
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

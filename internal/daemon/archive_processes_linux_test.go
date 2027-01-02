//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"
)

type archiveRefusalBody struct {
	Error struct {
		Code    string         `json:"code"`
		Details map[string]any `json:"details"`
	} `json:"error"`
}

func archiveRefusal(t *testing.T, body string) (string, map[string]any) {
	t.Helper()
	var out archiveRefusalBody
	if err := json.Unmarshal([]byte(body), &out); err != nil {
		t.Fatalf("refusal body %q: %v", body, err)
	}
	return out.Error.Code, out.Error.Details
}

func archiveProcessIDs(details map[string]any, field string) []string {
	raw, _ := details[field].([]any)
	ids := make([]string, 0, len(raw))
	for _, item := range raw {
		p, _ := item.(map[string]any)
		if id, _ := p["id"].(string); id != "" {
			ids = append(ids, id)
		}
	}
	return ids
}

func sortedStringContains(ids []string, want string) bool {
	for _, id := range ids {
		if id == want {
			return true
		}
	}
	return false
}

func TestArchiveRequestDecodesContractProcessToken(t *testing.T) {
	body, err := os.ReadFile("../../contracts/v1/examples/conversation-archive-request.json")
	if err != nil {
		t.Fatal(err)
	}
	var in archiveRequest
	if err := json.Unmarshal(body, &in); err != nil {
		t.Fatalf("contract request did not decode: %v", err)
	}
	if len(in.StopProcesses) != 1 || in.StopProcesses[0].ID != "proc_a11a" || in.StopProcesses[0].Token != "pt_1780000000000" {
		t.Fatalf("decoded stop processes: %+v", in.StopProcesses)
	}
	if len(in.EndSharing) != 1 || in.EndSharing[0] != "github:1001" {
		t.Fatalf("decoded end sharing: %+v", in.EndSharing)
	}
}

func TestArchiveStopsRealChildProcessOnlyAfterAgreement(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-real", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Käynnistä palvelin", activityCommand(1))
	h.quiescent(c, id)
	var pid int
	h.eventually("real background child started", func() bool {
		b, err := os.ReadFile(filepath.Join(h.root, "background-child.pid"))
		if err != nil {
			return false
		}
		pid, _ = strconv.Atoi(strings.TrimSpace(string(b)))
		return pid > 0
	})
	t.Cleanup(func() { _ = syscall.Kill(pid, syscall.SIGKILL) })
	if err := syscall.Kill(pid, 0); err != nil {
		t.Fatalf("child not alive before archive: %v", err)
	}

	refused := h.archiveAttempt(c, id, nil)
	code, details := archiveRefusal(t, refused.Body.String())
	if refused.Code != 409 || code != "process_stop_required" || !sortedStringContains(archiveProcessIDs(details, "processes"), "proc_1a2b") {
		t.Fatalf("unagreed archive: %d %s", refused.Code, refused.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("refused archive stopped Pi")
	}
	if err := syscall.Kill(pid, 0); err != nil {
		t.Fatalf("refused archive stopped the real child: %v", err)
	}

	agreed := h.archiveAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"stopped_processes"`) {
		t.Fatalf("agreed archive: %d %s", agreed.Code, agreed.Body.String())
	}
	if strings.Contains(agreed.Body.String(), `"directory"`) {
		t.Fatalf("archive reply added a field older pages reject: %s", agreed.Body.String())
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
	if err := syscall.Kill(pid, 0); err == nil || !errors.Is(err, syscall.ESRCH) {
		t.Fatalf("real child still present after archive: %v", err)
	}
	state, err := loadVisibility(h.root)
	if err != nil || archiveFact(state, nil, "pi:"+id) != "archived" {
		t.Fatalf("archive not committed: %v %v", state, err)
	}
}

func TestArchiveRefusesAProcessStartedAfterTheQuestion(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Käynnistä kaksi", activityCommand(1))
	h.quiescent(c, id)
	first := h.archiveAttempt(c, id, nil)
	code, details := archiveRefusal(t, first.Body.String())
	if first.Code != 409 || code != "process_stop_required" || !sortedStringContains(archiveProcessIDs(details, "processes"), "proc_1a2b") {
		t.Fatalf("first refusal: %d %s", first.Code, first.Body.String())
	}
	// A second process appears after the person saw the first list.
	h.setFile("background-extra", "1")
	second := h.archiveAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	code, details = archiveRefusal(t, second.Body.String())
	ids := archiveProcessIDs(details, "processes")
	if second.Code != 409 || code != "process_stop_required" || !sortedStringContains(ids, "proc_1a2b") || !sortedStringContains(ids, "proc_2b3c") {
		t.Fatalf("new process not asked about: %d %s", second.Code, second.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("refused archive stopped Pi")
	}
	// Agreeing to both exact instances stops them and commits.
	third := h.archiveAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}, {ID: "proc_2b3c", Token: "pt_2"}})
	if third.Code != 200 {
		t.Fatalf("agreed both: %d %s", third.Code, third.Body.String())
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
}

func TestArchiveCompanionRefusesAProcessThatArrivedBeforeStop(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Käynnistä palvelin", activityCommand(1))
	h.quiescent(c, id)
	// The daemon's preflight lists only proc_1a2b, then a new one exists at
	// the companion's atomic stop decision.
	h.setFile("background-arrives", "1")
	w := h.archiveAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	code, details := archiveRefusal(t, w.Body.String())
	ids := archiveProcessIDs(details, "processes")
	if w.Code != 409 || code != "process_stop_required" || !sortedStringContains(ids, "proc_3c4d") {
		t.Fatalf("companion arrival: %d %s", w.Code, w.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("refused companion stop stopped Pi")
	}
	// Clearing the surprise lets the same agreement succeed.
	h.setFile("background-arrives", "")
	w = h.archiveAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	if w.Code != 200 {
		t.Fatalf("retry after arrival: %d %s", w.Code, w.Body.String())
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
}

func TestArchiveRefusesLiveWorkBeforeStoppingAnything(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Käynnistä komento", activityCommand(1))
	h.quiescent(c, id)
	c.mu.Lock()
	c.sessions[id].compacting = true
	c.mu.Unlock()
	w := h.archiveAttempt(c, id, nil)
	code, _ := archiveRefusal(t, w.Body.String())
	if w.Code != 409 || code != "writer_conflict" || !h.live(c, id) {
		t.Fatalf("archive during compaction: %d %s", w.Code, w.Body.String())
	}
	c.mu.Lock()
	c.sessions[id].compacting = false
	c.mu.Unlock()
	h.archive(c, id)
	if h.live(c, id) {
		t.Fatal("idle archive after compaction kept Pi")
	}
}

func TestArchiveProcessStopFailureLeavesConversationActive(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-ignore", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Käynnistä kestävä", activityCommand(1))
	h.quiescent(c, id)
	w := h.archiveAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	code, details := archiveRefusal(t, w.Body.String())
	if w.Code != 409 || code != "archive_process_stop_failed" || !sortedStringContains(archiveProcessIDs(details, "remaining_processes"), "proc_1a2b") {
		t.Fatalf("stop failure: %d %s", w.Code, w.Body.String())
	}
	if strings.Contains(w.Body.String(), `"stopped_processes":null`) || !strings.Contains(w.Body.String(), `"stopped_processes":[]`) {
		t.Fatalf("empty stopped_processes must be an array: %s", w.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("failed process stop still stopped Pi")
	}
	state, err := loadVisibility(h.root)
	if err != nil || archiveFact(state, nil, "pi:"+id) != "active" {
		t.Fatalf("failed stop archived the conversation: %v %v", state, err)
	}
	// Once it can stop, the same archive proceeds.
	h.setFile("background-ignore", "")
	w = h.archiveAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	if w.Code != 200 {
		t.Fatalf("retry after stop failure: %d %s", w.Code, w.Body.String())
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
}

func TestArchiveStopAndCommitFailureKeepsConversationActive(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-real", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Käynnistä palvelin", activityCommand(1))
	h.quiescent(c, id)
	var pid int
	h.eventually("real child started", func() bool {
		b, err := os.ReadFile(filepath.Join(h.root, "background-child.pid"))
		if err != nil {
			return false
		}
		pid, _ = strconv.Atoi(strings.TrimSpace(string(b)))
		return pid > 0
	})
	t.Cleanup(func() { _ = syscall.Kill(pid, syscall.SIGKILL) })
	previous := archiveSaveVisibility
	archiveSaveVisibility = func(string, workspaceVisibility) error { return errors.New("synthetic commit failure") }
	defer func() { archiveSaveVisibility = previous }()

	w := h.archiveAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	code, details := archiveRefusal(t, w.Body.String())
	if w.Code != 409 || code != "archive_commit_failed" || !sortedStringContains(archiveProcessIDs(details, "stopped_processes"), "proc_1a2b") {
		t.Fatalf("commit failure: %d %s", w.Code, w.Body.String())
	}
	if h.live(c, id) {
		t.Fatal("Pi was left running after processes stopped")
	}
	if err := syscall.Kill(pid, 0); err == nil || !errors.Is(err, syscall.ESRCH) {
		t.Fatalf("child survived stopped-before-commit failure: %v", err)
	}
	state, err := loadVisibility(h.root)
	if err != nil || archiveFact(state, nil, "pi:"+id) != "active" {
		t.Fatalf("failed commit archived the conversation: %v %v", state, err)
	}
	// The conversation is still usable: the next message starts Pi again.
	archiveSaveVisibility = previous
	h.setFile("background", "")
	h.setFile("background-real", "")
	if w := h.send(c, id, "Jatka arkistoimatta", activityCommand(2)); w.Code != 200 {
		t.Fatalf("send after failed commit: %d %s", w.Code, w.Body.String())
	}
	h.eventually("resumed turn settles", func() bool {
		_, v := h.status(c, id)
		return v.State == "idle" && h.receipt(c, id, activityCommand(2)) == "accepted"
	})
}

// The exit reader can finish during archive's stopping state and mark the
// handle uncertain. Archive already proved the child reaped, so that proof,
// not the reader's EOF, decides the state left by a failed commit.
func TestArchiveFailedCommitWithExitReaderRaceLeavesStopped(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Käynnistä palvelin", activityCommand(1))
	h.quiescent(c, id)

	previousSave := archiveSaveVisibility
	archiveSaveVisibility = func(string, workspaceVisibility) error { return errors.New("synthetic commit failure") }
	defer func() { archiveSaveVisibility = previousSave }()

	proven := make(chan struct{})
	release := make(chan struct{})
	var releaseOnce sync.Once
	releaseArchive := func() { releaseOnce.Do(func() { close(release) }) }
	defer releaseArchive()
	previousProven := archivePiStopProven
	archivePiStopProven = func() {
		close(proven)
		<-release
	}
	defer func() { archivePiStopProven = previousProven }()

	watchBlocked := make(chan struct{})
	releaseWatch := make(chan struct{})
	var watchOnce sync.Once
	releaseWatchNow := func() { watchOnce.Do(func() { close(releaseWatch) }) }
	defer releaseWatchNow()
	previousWatch := piWatchReaped
	piWatchReaped = func(s *conversation) {
		if s.id == id {
			close(watchBlocked)
			<-releaseWatch
		}
	}
	defer func() { piWatchReaped = previousWatch }()

	settled := make(chan struct{})
	var settledOnce sync.Once
	previousDrain := piDrainSettled
	piDrainSettled = func(s *conversation) {
		if s.id == id {
			settledOnce.Do(func() { close(settled) })
		}
	}
	defer func() { piDrainSettled = previousDrain }()

	result := make(chan *httptest.ResponseRecorder, 1)
	go func() { result <- h.archiveAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}}) }()
	select {
	case <-proven:
	case <-time.After(30 * time.Second):
		t.Fatal("archive did not prove Pi stopped")
	}
	select {
	case <-watchBlocked:
	case <-time.After(30 * time.Second):
		t.Fatal("exit watcher did not see the reap")
	}
	// Archive and the exit watcher are paused. Let the output reader finish
	// its final switch first, so it sees the stopping state and marks the
	// handle uncertain, as it can during a failed archive.
	select {
	case <-settled:
	case <-time.After(30 * time.Second):
		t.Fatal("exit reader did not settle")
	}
	c.mu.Lock()
	stateBefore := ""
	if s := c.sessions[id]; s != nil {
		stateBefore = s.state
	}
	c.mu.Unlock()
	if stateBefore != "uncertain" {
		t.Fatalf("exit reader state before archive settled: %q, want uncertain", stateBefore)
	}
	releaseArchive()
	w := <-result
	code, _ := archiveRefusal(t, w.Body.String())
	if w.Code != 409 || code != "archive_commit_failed" {
		t.Fatalf("commit failure: %d %s", w.Code, w.Body.String())
	}
	archiveSaveVisibility = previousSave
	archivePiStopProven = previousProven
	piDrainSettled = previousDrain
	c.mu.Lock()
	stateAfter := ""
	if s := c.sessions[id]; s != nil {
		stateAfter = s.state
	}
	c.mu.Unlock()
	if stateAfter != "stopped" {
		t.Fatalf("failed archive left state %q, want stopped", stateAfter)
	}
	releaseWatchNow()
	piWatchReaped = previousWatch
	if w := h.send(c, id, "Jatka arkistoimatta", activityCommand(2)); w.Code != 200 {
		t.Fatalf("send after failed commit: %d %s", w.Code, w.Body.String())
	}
	h.eventually("resumed turn settles", func() bool {
		_, v := h.status(c, id)
		return v.State == "idle" && h.receipt(c, id, activityCommand(2)) == "accepted"
	})
}

func TestArchiveWithOnlyTaskfleetWaitArchivesWithoutQuestion(t *testing.T) {
	const runID = "01m53wnktnxb4w2xgdd79a66de"
	for _, tc := range []struct{ name, creator string }{
		{"no ownership record", ""},
		{"foreign", "55555555-5555-4555-8555-555555555555"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := newHeldHarness(t)
			h.setFile("background", "1")
			h.setFile("background-wait-command", "taskfleet run wait "+runID+" --ignore-context-notices --output json")
			if tc.creator != "" {
				fake := newFakeArchiveTaskfleet(t, h.root)
				fake.setRuns([]map[string]any{handoffWaitRun(h.root, runID, tc.creator)})
			}
			c, stop := h.daemon()
			defer stop()
			id := h.create(c)
			h.converse(c, id, "Odota workeria", activityCommand(1))
			h.quiescent(c, id)
			w := h.archiveAttempt(c, id, nil)
			if w.Code != 200 || strings.Contains(w.Body.String(), `"stopped_processes"`) {
				t.Fatalf("wait-only archive: %d %s", w.Code, w.Body.String())
			}
			if h.live(c, id) {
				t.Fatal("wait-only archive kept Pi")
			}
		})
	}
}

func TestArchiveStopsTreeOnlyWrappedWaitWithoutQuestion(t *testing.T) {
	const runID = "01m53wnktnxb4w2xgdd79a66de"
	for _, tc := range []struct{ name, command string }{
		{"sleep then exec", "sleep 2; exec taskfleet run wait " + runID + " --ignore-context-notices --output json"},
		{"script at its wait", "./wait-loop.sh"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := newHeldHarness(t)
			h.setFile("background", "1")
			h.setFile("background-wait-command", tc.command)
			h.setFile("background-wait-run-ids", runID)
			h.setFile("background-auto-wait", "1")
			c, stop := h.daemon()
			defer stop()
			id := h.create(c)
			h.converse(c, id, "Odota skriptillä", activityCommand(1))
			h.quiescent(c, id)
			w := h.archiveAttempt(c, id, nil)
			if w.Code != 200 || strings.Contains(w.Body.String(), `"stopped_processes"`) {
				t.Fatalf("tree-only wait archive: %d %s", w.Code, w.Body.String())
			}
			if h.live(c, id) {
				t.Fatal("tree-only wait archive kept Pi")
			}
		})
	}
}

func TestArchiveAsksAboutWrapperDoingWork(t *testing.T) {
	const runID = "01m53wnktnxb4w2xgdd79a66de"
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-wait-command", "./wait-loop.sh")
	h.setFile("background-wait-run-ids", runID)
	h.setFile("background-auto-wait", "0")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Odota ja käännä", activityCommand(1))
	h.quiescent(c, id)
	w := h.archiveAttempt(c, id, nil)
	code, details := archiveRefusal(t, w.Body.String())
	if w.Code != 409 || code != "process_stop_required" || !sortedStringContains(archiveProcessIDs(details, "processes"), "proc_1a2b") {
		t.Fatalf("working wrapper did not ask: %d %s", w.Code, w.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("refused working wrapper archive stopped Pi")
	}
}

func TestArchiveAsksWhenWaitingTreeStartsWorkingBeforeStop(t *testing.T) {
	const runID = "01m53wnktnxb4w2xgdd79a66de"
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-wait-command", "./wait-then-build.sh")
	h.setFile("background-wait-run-ids", runID)
	h.setFile("background-auto-wait", "1")
	h.setFile("background-auto-wait-stop", "0")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Odota ja käännä", activityCommand(1))
	h.quiescent(c, id)
	w := h.archiveAttempt(c, id, nil)
	code, details := archiveRefusal(t, w.Body.String())
	if w.Code != 409 || code != "process_stop_required" || !sortedStringContains(archiveProcessIDs(details, "processes"), "proc_1a2b") {
		t.Fatalf("tree that started working before stop did not ask: %d %s", w.Code, w.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("refused changed-tree archive stopped Pi")
	}
	h.setFile("background-auto-wait-stop", "1")
	w = h.archiveAttempt(c, id, nil)
	if w.Code != 200 || h.live(c, id) {
		t.Fatalf("wait archive after tree returned to waiting: %d %s", w.Code, w.Body.String())
	}
}

func TestArchiveRefusesUnreadableProcessState(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-state", "unknown")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Tuntematon tila", activityCommand(1))
	h.quiescent(c, id)
	w := h.archiveAttempt(c, id, nil)
	code, _ := archiveRefusal(t, w.Body.String())
	if w.Code != 409 || code != "process_state_unknown" {
		t.Fatalf("unknown process state: %d %s", w.Code, w.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("unknown process state stopped Pi")
	}
	state, err := loadVisibility(h.root)
	if err != nil || archiveFact(state, nil, "pi:"+id) != "active" {
		t.Fatalf("unknown process state archived the conversation: %v %v", state, err)
	}
}

// While one conversation's archive waits for its process to stop, another
// conversation can still be archived, created and renamed without waiting.
func TestArchiveStopsOutsideWriterSoOtherConversationsContinue(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-stop-delay", "2")
	c, stop := h.daemon()
	defer stop()
	first := h.create(c)
	h.converse(c, first, "Ensimmäinen", activityCommand(1))
	h.quiescent(c, first)
	second := h.create(c)
	h.converse(c, second, "Toinen", activityCommand(2))
	h.quiescent(c, second)
	done := make(chan *httptest.ResponseRecorder, 1)
	go func() {
		done <- h.archiveAttempt(c, first, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	}()
	h.eventually("first archive stop began", func() bool {
		_, err := os.Stat(filepath.Join(h.root, "background-stop-started"))
		return err == nil
	})
	// The first archive already read its process list; finishing the fixture
	// leaves the second conversation with nothing running.
	h.setFile("background-state", "finished")
	began := time.Now()
	if w := h.archiveAttempt(c, second, nil); w.Code != 200 {
		t.Fatalf("second archive while first stops: %d %s", w.Code, w.Body.String())
	}
	third := h.create(c)
	if code, state := h.rename(c, third, h.workspace, "Kolmas"); code != 200 || state != "held" && state != "done" {
		t.Fatalf("create and rename while first stops: %d %s", code, state)
	}
	if elapsed := time.Since(began); elapsed > time.Second {
		t.Fatalf("other operations waited %s for the first archive's stop", elapsed)
	}
	select {
	case w := <-done:
		t.Fatalf("first archive finished before its stop delay: %d %s", w.Code, w.Body.String())
	default:
	}
	if w := <-done; w.Code != 200 {
		t.Fatalf("first archive: %d %s", w.Code, w.Body.String())
	}
}

// Once stopping began, a closed tab must not cancel the archive of what
// already stopped.
func TestArchiveCommitSurvivesACancelledRequestAfterStops(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-stop-delay", "0.4")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Käynnistä", activityCommand(1))
	h.quiescent(c, id)
	sessions, err := nativeSessions(c.nativeCfg())
	if err != nil {
		t.Fatal(err)
	}
	observation := ""
	for _, n := range sessions {
		if n.id == id {
			observation = archiveObservation(n)
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan *httptest.ResponseRecorder, 1)
	go func() {
		w := httptest.NewRecorder()
		c.archiveInput(ctx, w, id, archiveRequest{WorkspaceID: h.workspace, Archived: true, ObservationToken: observation, PreviousArchive: "active", StopProcesses: []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}}})
		done <- w
	}()
	h.eventually("archive stop began", func() bool {
		_, err := os.Stat(filepath.Join(h.root, "background-stop-started"))
		return err == nil
	})
	cancel()
	if w := <-done; w.Code != 200 {
		t.Fatalf("archive cancelled during stop: %d %s", w.Code, w.Body.String())
	}
	state, err := loadVisibility(h.root)
	if err != nil || archiveFact(state, nil, "pi:"+id) != "archived" {
		t.Fatalf("cancelled request lost the archive: %v %v", state, err)
	}
}

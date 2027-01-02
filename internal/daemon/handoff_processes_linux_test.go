//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

func handoffTestOffer(t *testing.T, h *heldHarness, c *ConversationController, from, key string) {
	t.Helper()
	c.mu.Lock()
	source := c.sessions[from]
	generation := source.rpc.processGeneration
	c.mu.Unlock()
	body := fmt.Sprintf(`{"idempotency_key":%q,"title":"Next","preview":"Review the draft","prompt":"Synthetic opening"}`, key)
	path := fmt.Sprintf("%s?current=true&id=pi:%s&workspace_id=%s&generation=%s", AgentHandoffPath, from, h.workspace, generation)
	r := httptest.NewRequest("POST", path, strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	c.offerHandoff(w, r)
	if w.Code != 200 {
		t.Fatalf("offer handoff: %d %s", w.Code, w.Body.String())
	}
}

func handoffStartRequest(t *testing.T, c *ConversationController, from, key string, stops []archiveProcessStop) *httptest.ResponseRecorder {
	t.Helper()
	body := map[string]any{"action": "start", "offer_id": key}
	if len(stops) > 0 {
		body["stop_processes"] = stops
	}
	encoded, _ := json.Marshal(body)
	r := httptest.NewRequest("POST", "/", bytes.NewReader(encoded))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	c.browserHandoff(w, r, from)
	return w
}

func heldSettledSource(t *testing.T, h *heldHarness, c *ConversationController, prompt string) (string, *conversation) {
	t.Helper()
	from := h.create(c)
	c.mu.Lock()
	source := c.sessions[from]
	c.mu.Unlock()
	if w := h.send(c, from, prompt, heldA); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	h.eventually("source idle with native history", func() bool {
		c.mu.Lock()
		settled := source.settled && handoffIdle(source)
		c.mu.Unlock()
		return settled && h.receipt(c, from, heldA) == "accepted" && c.handoffNativePath(source) != ""
	})
	return from, source
}

func TestHandoffStopsAgreedRealProcessAndTellsSuccessorAndSource(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-real", "1")
	c, stop := h.daemon()
	defer stop()
	from, source := heldSettledSource(t, h, c, "Käynnistä palvelin")
	var pid int
	h.eventually("real child started", func() bool {
		b, err := os.ReadFile(filepath.Join(h.root, "background-child.pid"))
		if err != nil {
			return false
		}
		_, _ = fmt.Sscan(strings.TrimSpace(string(b)), &pid)
		return pid > 0
	})
	t.Cleanup(func() { _ = syscall.Kill(pid, syscall.SIGKILL) })
	if err := syscall.Kill(pid, 0); err != nil {
		t.Fatalf("child not alive before handoff: %v", err)
	}
	const key = "22222222-2222-4222-8222-222222222222"
	handoffTestOffer(t, h, c, from, key)
	refused := handoffStartRequest(t, c, from, key, nil)
	code, details := archiveRefusal(t, refused.Body.String())
	if refused.Code != 409 || code != "process_stop_required" || !sortedStringContains(archiveProcessIDs(details, "processes"), "proc_1a2b") {
		t.Fatalf("unagreed handoff: %d %s", refused.Code, refused.Body.String())
	}
	if err := syscall.Kill(pid, 0); err != nil {
		t.Fatalf("refused handoff stopped the real child: %v", err)
	}
	if _, err := os.Stat(filepath.Join(h.root, "handoff-opening.log")); !os.IsNotExist(err) {
		t.Fatal("refused handoff created a successor")
	}
	agreed := handoffStartRequest(t, c, from, key, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"stopped_processes"`) {
		t.Fatalf("agreed handoff: %d %s", agreed.Code, agreed.Body.String())
	}
	h.eventually("source archived after opening proof", func() bool {
		state, err := loadVisibility(h.root)
		return err == nil && archiveFact(state, nil, "pi:"+from) == "archived" && handoffAnnotation(state, from).Archived
	})
	if err := syscall.Kill(pid, 0); err == nil || !errors.Is(err, syscall.ESRCH) {
		t.Fatalf("real child still present after handoff: %v", err)
	}
	openingLog, err := os.ReadFile(filepath.Join(h.root, "handoff-opening.log"))
	if err != nil {
		t.Fatal(err)
	}
	var opening struct {
		StoppedProcesses []struct {
			Name      string `json:"name"`
			Command   string `json:"command"`
			Directory string `json:"directory"`
		} `json:"stopped_processes"`
	}
	lines := strings.Split(strings.TrimSpace(string(openingLog)), "\n")
	if err := json.Unmarshal([]byte(lines[0]), &opening); err != nil || len(opening.StoppedProcesses) != 1 {
		t.Fatalf("opening dispatch: %s (%v)", openingLog, err)
	}
	stopped := opening.StoppedProcesses[0]
	if stopped.Name != "kääntäjä" || stopped.Command != "make" || !strings.HasSuffix(stopped.Directory, filepath.Join("src", "project")) {
		t.Fatalf("successor was not told name, command and directory: %+v", stopped)
	}
	sessions, err := nativeSessions(c.nativeCfg())
	if err != nil {
		t.Fatal(err)
	}
	var sourcePath string
	for _, n := range sessions {
		if n.id == from {
			sourcePath = n.path
		}
	}
	if sourcePath == "" {
		t.Fatal("source history missing")
	}
	history, _ := os.ReadFile(sourcePath)
	if !strings.Contains(string(history), "oh-handoff-process-stop") {
		t.Fatalf("source agent was not told what stopped: %s", history)
	}
	if !h.live(c, from) {
		// The handoff archive's deferred idle stop may already have reaped the
		// source; the source's own record is what tells its next start.
	} else if source == nil {
		t.Fatal("source handle missing")
	}
}

func TestHandoffStopsAutomaticWaitWithoutQuestion(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-wait", "1")
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Odota workeria")
	const runID = "01m53wnktnxb4w2xgdd79a66de"
	fake := newFakeArchiveTaskfleet(t, h.root)
	fake.setRuns([]map[string]any{handoffWaitRun(h.root, runID, from)})
	const key = "22222222-2222-4222-8222-222222222223"
	handoffTestOffer(t, h, c, from, key)
	started := handoffStartRequest(t, c, from, key, nil)
	if started.Code != 200 || !strings.Contains(started.Body.String(), `"transition"`) {
		t.Fatalf("wait-only handoff asked or refused: %d %s", started.Code, started.Body.String())
	}
	h.eventually("source archived after opening proof", func() bool {
		state, err := loadVisibility(h.root)
		return err == nil && archiveFact(state, nil, "pi:"+from) == "archived"
	})
	if _, err := os.Stat(filepath.Join(h.root, "handoff-stopped-source.log")); !os.IsNotExist(err) {
		t.Fatal("automatic wait was named to the source")
	}
	opening, err := os.ReadFile(filepath.Join(h.root, "handoff-opening.log"))
	if err != nil || !bytes.Contains(opening, []byte(runID)) || bytes.Contains(opening, []byte("taskfleet run wait")) {
		t.Fatalf("opening should name the moved run, not the wait: %s (%v)", opening, err)
	}
}

func TestHandoffFailedOpeningKeepsSourceActiveAndReportsStopped(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("handoff-no-proof", "1")
	previous := handoffProofTimeout
	handoffProofTimeout = 900 * time.Millisecond
	defer func() { handoffProofTimeout = previous }()
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Käynnistä palvelin")
	began := time.Now().UTC()
	wake := scheduledWake{ID: "wk_1234567890abcdef", AgentID: "pi:" + from, At: stamp(began.Add(time.Hour)), SetAt: stamp(began.Add(-time.Hour)), SetBy: "agent", Status: "pending", Note: "Synthetic reminder"}
	if err := saveWakes(h.root, wakesFile{SchemaVersion: 1, Wakes: []scheduledWake{wake}}, began); err != nil {
		t.Fatal(err)
	}
	const key = "22222222-2222-4222-8222-222222222224"
	handoffTestOffer(t, h, c, from, key)
	started := handoffStartRequest(t, c, from, key, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	if started.Code != 200 {
		t.Fatalf("handoff start: %d %s", started.Code, started.Body.String())
	}
	h.eventually("failed opening reported source kept", func() bool {
		state, err := loadVisibility(h.root)
		link := handoffAnnotation(state, from)
		c.mu.Lock()
		attempt := c.sessions[from] != nil && c.sessions[from].handoff != nil
		c.mu.Unlock()
		return err == nil && link.To != "" && !link.Archived && !attempt && archiveFact(state, nil, "pi:"+from) == "active"
	})
	state, err := loadVisibility(h.root)
	if err != nil {
		t.Fatal(err)
	}
	link := handoffAnnotation(state, from)
	if len(link.StoppedProcesses) != 1 || link.StoppedProcesses[0].Name != "kääntäjä" {
		t.Fatalf("link lost what stopped: %+v", link.StoppedProcesses)
	}
	wakes, err := readWakes(h.root)
	if err != nil || len(wakes.Wakes) != 1 || wakes.Wakes[0].AgentID != "pi:"+from {
		t.Fatalf("failed opening moved the wake: %+v %v", wakes.Wakes, err)
	}
	// The source and the successor both report what was stopped.
	sourceRead := httptest.NewRecorder()
	c.readHandoff(sourceRead, from)
	if sourceRead.Code != 200 || !strings.Contains(sourceRead.Body.String(), `"transition_state":"source_kept"`) || !strings.Contains(sourceRead.Body.String(), "kääntäjä") {
		t.Fatalf("source read: %d %s", sourceRead.Code, sourceRead.Body.String())
	}
	destRead := httptest.NewRecorder()
	c.readHandoff(destRead, link.To)
	if destRead.Code != 200 || !strings.Contains(destRead.Body.String(), `"previous_state":"source_kept"`) || !strings.Contains(destRead.Body.String(), "kääntäjä") {
		t.Fatalf("successor read: %d %s", destRead.Code, destRead.Body.String())
	}
	if _, err := os.Stat(filepath.Join(h.root, "handoff-stopped-source.log")); err != nil {
		t.Fatalf("source was not told: %v", err)
	}
	if !h.live(c, from) {
		t.Fatal("failed opening stopped the source Pi")
	}
}

func TestHandoffMoveCrashKeepsOneOwnerAndFinishes(t *testing.T) {
	c, home := takeoverFixture(t)
	link := handoffLink{From: takeoverOld, To: turnTestID, Key: "33333333-3333-4333-8333-333333333333"}
	workers, code := c.handoffWorkers(t.Context(), link)
	if code != "" || len(workers) != 2 {
		t.Fatalf("worker selection: %q %+v", code, workers)
	}
	began := time.Now().UTC()
	wake := scheduledWake{ID: "wk_1234567890abcdef", AgentID: "pi:" + takeoverOld, At: stamp(began.Add(time.Hour)), SetAt: stamp(began.Add(-time.Hour)), SetBy: "agent", Status: "pending", Note: "Synthetic reminder"}
	if err := saveWakes(home, wakesFile{SchemaVersion: 1, Wakes: []scheduledWake{wake}}, began); err != nil {
		t.Fatal(err)
	}
	previous := handoffMoveAfterStep
	defer func() { handoffMoveAfterStep = previous }()
	// Crash after the wakes file was replaced, before run-owners.json.
	handoffMoveAfterStep = func(step string) bool { return step == "wakes" }
	if moveHandoffState(home, began, link, workers, began) {
		t.Fatal("injected crash after wakes did not stop the move")
	}
	wakes, err := readWakes(home)
	if err != nil || len(wakes.Wakes) != 1 || wakes.Wakes[0].AgentID != "pi:"+turnTestID || wakes.Wakes[0].OriginAgentID != "pi:"+takeoverOld {
		t.Fatalf("wakes after crash: %+v %v", wakes.Wakes, err)
	}
	if got := owner(t, c, home, takeoverWorker); got != takeoverOld {
		t.Fatalf("worker moved before its file was written: %q", got)
	}
	// Crash after both files were replaced but before the source archive.
	handoffMoveAfterStep = func(step string) bool { return step == "workers" }
	if moveHandoffState(home, began, link, workers, began) {
		t.Fatal("injected crash after workers did not stop the move")
	}
	state, err := loadVisibility(home)
	if err != nil || archiveFact(state, nil, "pi:"+takeoverOld) != "active" || handoffAnnotation(state, takeoverOld).Archived {
		t.Fatalf("source archived before the recovery step: %v", err)
	}
	for _, id := range []string{takeoverWorker, takeoverSecond} {
		if got := owner(t, c, home, id); got != turnTestID {
			t.Fatalf("worker %s belongs to %q, want successor", id, got)
		}
	}
	handoffMoveAfterStep = func(string) bool { return false }
	if !moveHandoffState(home, began, link, workers, began) {
		t.Fatal("idempotent move did not finish")
	}
	wakes, err = readWakes(home)
	if err != nil || len(wakes.Wakes) != 1 || wakes.Wakes[0].AgentID != "pi:"+turnTestID {
		t.Fatalf("wake duplicated or lost: %+v %v", wakes.Wakes, err)
	}
}

func TestHandoffMovesADueUnattemptedWakeAndDeliversItOnceAtTheSuccessor(t *testing.T) {
	for _, tc := range []struct {
		name string
		wait func(*scheduledWake, time.Time)
	}{
		{"never attempted", func(*scheduledWake, time.Time) {}},
		{"waited for a busy turn", func(w *scheduledWake, began time.Time) { w.LastAttempt = stamp(began) }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := newHeldHarness(t)
			h.setFile("background", "1")
			h.setFile("background-state", "finished")
			c, stop := h.daemon()
			defer stop()
			from, _ := heldSettledSource(t, h, c, "Jatka uuteen keskusteluun")
			const key = "22222222-2222-4222-8222-222222222241"
			handoffTestOffer(t, h, c, from, key)
			began := time.Now().UTC()
			wake := scheduledWake{ID: "wk_1234567890abcdef", AgentID: "pi:" + from, At: stamp(began.Add(-time.Minute)), SetAt: stamp(began.Add(-time.Hour)), SetBy: "agent", Status: "pending", Note: "Synthetic reminder"}
			tc.wait(&wake, began)
			if err := saveWakes(h.root, wakesFile{SchemaVersion: 1, Wakes: []scheduledWake{wake}}, began); err != nil {
				t.Fatal(err)
			}
			started := handoffStartRequest(t, c, from, key, nil)
			if started.Code != 200 || !strings.Contains(started.Body.String(), `"transition"`) {
				t.Fatalf("due wake refused the handoff: %d %s", started.Code, started.Body.String())
			}
			h.eventually("source archived", func() bool {
				state, err := loadVisibility(h.root)
				return err == nil && archiveFact(state, nil, "pi:"+from) == "archived"
			})
			state, err := loadVisibility(h.root)
			if err != nil {
				t.Fatal(err)
			}
			to := handoffAnnotation(state, from).To
			value, err := readWakes(h.root)
			if err != nil || len(value.Wakes) != 1 || value.Wakes[0].AgentID != "pi:"+to || value.Wakes[0].Status != "pending" || value.Wakes[0].LastAttempt != "" {
				t.Fatalf("wake did not move once to the successor: %+v %v", value.Wakes, err)
			}
			h.eventually("successor idle", func() bool { _, v := h.status(c, to); return v.State == "idle" })
			if fired, _ := c.processDueWakes(context.Background()); fired != 1 {
				t.Fatalf("due wake fired %d times, want 1", fired)
			}
			if fired, _ := c.processDueWakes(context.Background()); fired != 0 {
				t.Fatalf("due wake fired again: %d", fired)
			}
			sent := h.lines("scheduled.log")
			if len(sent) != 1 {
				t.Fatalf("scheduled wakes sent: %v", sent)
			}
			var q map[string]any
			_ = json.Unmarshal([]byte(sent[0]), &q)
			if q["session_id"] != to || q["wake"].(map[string]any)["note"] != "Synthetic reminder" {
				t.Fatalf("wake did not reach the successor: %s", sent[0])
			}
			value, _ = readWakes(h.root)
			if value.Wakes[0].Status != "fired" {
				t.Fatalf("wake not recorded fired: %+v", value.Wakes[0])
			}
		})
	}
}

func TestHandoffDoublePressWithDueWakeMovesAndDeliversOnce(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-state", "finished")
	h.setFile("handoff-proof-hold", "1")
	c, stop := h.daemon()
	defer stop()
	from, _ := heldSettledSource(t, h, c, "Jatka kerran")
	const key = "22222222-2222-4222-8222-222222222242"
	handoffTestOffer(t, h, c, from, key)
	began := time.Now().UTC()
	wake := scheduledWake{ID: "wk_1234567890abcdea", AgentID: "pi:" + from, At: stamp(began.Add(-time.Minute)), SetAt: stamp(began.Add(-time.Hour)), SetBy: "agent", Status: "pending", Note: "Synthetic reminder"}
	if err := saveWakes(h.root, wakesFile{SchemaVersion: 1, Wakes: []scheduledWake{wake}}, began); err != nil {
		t.Fatal(err)
	}
	first := handoffStartRequest(t, c, from, key, nil)
	if first.Code != 200 {
		t.Fatalf("first press: %d %s", first.Code, first.Body.String())
	}
	second := handoffStartRequest(t, c, from, key, nil)
	if second.Code != 409 || !strings.Contains(second.Body.String(), `"code":"handoff_in_progress"`) {
		t.Fatalf("second press: %d %s", second.Code, second.Body.String())
	}
	h.setFile("handoff-proof-hold", "")
	h.eventually("source archived", func() bool {
		state, err := loadVisibility(h.root)
		return err == nil && archiveFact(state, nil, "pi:"+from) == "archived"
	})
	if opened := h.lines("handoff-opening.log"); len(opened) != 1 {
		t.Fatalf("two presses dispatched %d handoffs", len(opened))
	}
	state, err := loadVisibility(h.root)
	if err != nil {
		t.Fatal(err)
	}
	to := handoffAnnotation(state, from).To
	value, err := readWakes(h.root)
	if err != nil || len(value.Wakes) != 1 || value.Wakes[0].AgentID != "pi:"+to || value.Wakes[0].Status != "pending" {
		t.Fatalf("wake after two presses: %+v %v", value.Wakes, err)
	}
	h.eventually("successor idle", func() bool { _, v := h.status(c, to); return v.State == "idle" })
	if fired, _ := c.processDueWakes(context.Background()); fired != 1 {
		t.Fatalf("due wake fired %d times, want 1", fired)
	}
	if fired, _ := c.processDueWakes(context.Background()); fired != 0 || len(h.lines("scheduled.log")) != 1 {
		t.Fatalf("due wake fired again: %d", fired)
	}
}

func TestHandoffRecoveryFinishesMoveAndArchive(t *testing.T) {
	home := t.TempDir()
	cwd := filepath.Join(home, "src", "project")
	root := filepath.Join(home, ".pi", "agent", "sessions")
	for _, d := range []string{cwd, root} {
		if err := os.MkdirAll(d, 0700); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from := "11111111-1111-4111-8111-111111111111"
	to := "22222222-2222-4222-8222-222222222222"
	key := "33333333-3333-4333-8333-333333333333"
	now := time.Now().UTC()
	sourcePath := filepath.Join(root, "source.jsonl")
	sourceBody := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n", from, cwd) +
		`{"type":"message","id":"m1","message":{"role":"user","content":"saved"}}` + "\n"
	if err := os.WriteFile(sourcePath, []byte(sourceBody), 0600); err != nil {
		t.Fatal(err)
	}
	destPath := filepath.Join(root, "dest.jsonl")
	destBody := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n", to, cwd) +
		fmt.Sprintf(`{"type":"custom_message","id":"opening","parentId":null,"customType":"oh-conversation-handoff","display":true,"content":"Synthetic","details":{"id":%q}}`+"\n", key)
	if err := os.WriteFile(destPath, []byte(destBody), 0600); err != nil {
		t.Fatal(err)
	}
	fd, err := unix.Open(cwd, unix.O_PATH|unix.O_DIRECTORY, 0)
	if err != nil {
		t.Fatal(err)
	}
	info, err := stat(fd)
	unix.Close(fd)
	if err != nil {
		t.Fatal(err)
	}
	const wsid = "ws_12345678"
	c := &ConversationController{writerProc: t.TempDir(), home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{}}
	c.discover = func(transport.Config) Discovery {
		return Discovery{State: "present", Entries: []Workspace{{Name: "project", Kind: "directory", WorkspaceID: wsid, dev: uint64(info.Dev), ino: info.Ino}}}
	}
	ownerLock, err := acquirePiOwnership(home, from)
	if err != nil {
		t.Fatal(err)
	}
	if err := ownerLock.markBrowser(wsid, cwd); err != nil {
		t.Fatal(err)
	}
	_ = ownerLock.release()
	link := handoffLink{From: from, To: to, Key: key, Began: now.Format(time.RFC3339Nano)}
	offer := handoffOffer{handoffOfferRequest: handoffOfferRequest{Key: key, Title: "Next", Preview: "Review", Prompt: "Synthetic opening"}}
	state, err := loadVisibility(home)
	if err != nil {
		t.Fatal(err)
	}
	if putHandoff(state, link) != nil || putHandoffOffers(state, from, handoffOffers{Offer: &offer}) != nil || saveVisibility(home, state) != nil {
		t.Fatal("persist unfinished handoff")
	}
	wake := scheduledWake{ID: "wk_1234567890abcdef", AgentID: "pi:" + from, At: stamp(now.Add(-time.Minute)), SetAt: stamp(now.Add(-time.Hour)), SetBy: "agent", Status: "pending", Note: "Synthetic reminder"}
	if err := saveWakes(home, wakesFile{SchemaVersion: 1, Wakes: []scheduledWake{wake}}, now); err != nil {
		t.Fatal(err)
	}
	c.recoverHandoffs(context.Background())
	after, err := loadVisibility(home)
	if err != nil || archiveFact(after, nil, "pi:"+from) != "archived" || !handoffAnnotation(after, from).Archived {
		t.Fatalf("recovery did not archive: %+v %v", after.Conversations, err)
	}
	wakes, err := readWakes(home)
	if err != nil || len(wakes.Wakes) != 1 || wakes.Wakes[0].AgentID != "pi:"+to {
		t.Fatalf("recovery did not move the wake: %+v %v", wakes.Wakes, err)
	}
	var sent []scheduledWake
	c.wakeDeliver = func(w scheduledWake, _ int64) (string, bool) {
		sent = append(sent, w)
		return "", false
	}
	if fired, _ := c.processDueWakes(context.Background()); fired != 1 || len(sent) != 1 || sent[0].AgentID != "pi:"+to {
		t.Fatalf("recovered wake fired %d times: %+v", fired, sent)
	}
	if fired, _ := c.processDueWakes(context.Background()); fired != 0 || len(sent) != 1 {
		t.Fatalf("recovered wake fired again: %d %+v", fired, sent)
	}
}

// A wake whose delivery may have reached Pi before the daemon stopped is
// recorded as attempted before the companion is asked, so no handoff moves
// it; the source retries it and Pi's own id deduplication keeps it single.
func TestWakeDeliveryIsMarkedAttemptedBeforeTheCompanionSeesIt(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	now := time.Now().UTC()
	wake := scheduledWake{ID: "wk_1234567890abcdef", AgentID: "pi:" + heldA, At: stamp(now.Add(-time.Minute)), SetAt: stamp(now.Add(-time.Hour)), SetBy: "agent", Status: "pending", Note: "Synthetic reminder"}
	if err := saveWakes(h.root, wakesFile{SchemaVersion: 1, Wakes: []scheduledWake{wake}}, now); err != nil {
		t.Fatal(err)
	}
	marked := false
	c.wakeDeliver = func(w scheduledWake, _ int64) (string, bool) {
		value, err := readWakes(h.root)
		if err == nil && len(value.Wakes) == 1 && value.Wakes[0].LastAttempt != "" {
			marked = true
		}
		return "unconfirmed", true // the companion accepted it, but the receipt was lost
	}
	c.processDueWakes(context.Background())
	if !marked {
		t.Fatal("delivery began without recording the attempt first")
	}
	value, err := readWakes(h.root)
	if err != nil || len(value.Wakes) != 1 {
		t.Fatalf("wakes: %+v %v", value.Wakes, err)
	}
	got := value.Wakes[0]
	if got.Status != "pending" || got.Attempts != 1 || got.LastAttempt == "" {
		t.Fatalf("uncertain wake record: %+v", got)
	}
	if wakesCanFollow(value, "pi:"+heldA, now) {
		t.Fatal("a wake whose delivery may have reached Pi was allowed to follow a handoff")
	}
}

func TestHandoffRefusesAFailedStopAndLetsTheSameOfferRetry(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-ignore", "1")
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Käynnistä kestävä")
	const key = "22222222-2222-4222-8222-222222222225"
	handoffTestOffer(t, h, c, from, key)
	failed := handoffStartRequest(t, c, from, key, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	code, details := archiveRefusal(t, failed.Body.String())
	if failed.Code != 409 || code != "archive_process_stop_failed" || !sortedStringContains(archiveProcessIDs(details, "remaining_processes"), "proc_1a2b") {
		t.Fatalf("failed handoff stop: %d %s", failed.Code, failed.Body.String())
	}
	if !h.live(c, from) {
		t.Fatal("failed handoff stop stopped the source Pi")
	}
	if _, err := os.Stat(filepath.Join(h.root, "handoff-opening.log")); !os.IsNotExist(err) {
		t.Fatal("failed stop opened a successor")
	}
	state, err := loadVisibility(h.root)
	if err != nil || handoffAnnotation(state, from).To != "" || archiveFact(state, nil, "pi:"+from) != "active" {
		t.Fatal("failed stop claimed or archived the source")
	}
	h.setFile("background-ignore", "")
	if w := handoffStartRequest(t, c, from, key, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}}); w.Code != 200 {
		t.Fatalf("retry after stop failure: %d %s", w.Code, w.Body.String())
	}
	h.eventually("source archived after retry", func() bool {
		state, err := loadVisibility(h.root)
		return err == nil && archiveFact(state, nil, "pi:"+from) == "archived"
	})
}

func TestHandoffNamesAProcessThatArrivedAfterTheQuestion(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Käynnistä kaksi")
	const key = "22222222-2222-4222-8222-222222222226"
	handoffTestOffer(t, h, c, from, key)
	first := handoffStartRequest(t, c, from, key, nil)
	code, details := archiveRefusal(t, first.Body.String())
	if first.Code != 409 || code != "process_stop_required" || !sortedStringContains(archiveProcessIDs(details, "processes"), "proc_1a2b") {
		t.Fatalf("first handoff refusal: %d %s", first.Code, first.Body.String())
	}
	h.setFile("background-extra", "1")
	second := handoffStartRequest(t, c, from, key, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	code, details = archiveRefusal(t, second.Body.String())
	ids := archiveProcessIDs(details, "processes")
	if second.Code != 409 || code != "process_stop_required" || !sortedStringContains(ids, "proc_1a2b") || !sortedStringContains(ids, "proc_2b3c") {
		t.Fatalf("new process not asked about: %d %s", second.Code, second.Body.String())
	}
	if !h.live(c, from) {
		t.Fatal("refused handoff stopped the source Pi")
	}
	if _, err := os.Stat(filepath.Join(h.root, "handoff-opening.log")); !os.IsNotExist(err) {
		t.Fatal("refused handoff opened a successor")
	}
	third := handoffStartRequest(t, c, from, key, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}, {ID: "proc_2b3c", Token: "pt_2"}})
	if third.Code != 200 {
		t.Fatalf("agreed both: %d %s", third.Code, third.Body.String())
	}
}

func TestHandoffRecoveryLeavesAKeptSourceAfterItsOfferRetired(t *testing.T) {
	home := t.TempDir()
	root := filepath.Join(home, ".pi", "agent", "sessions")
	if err := os.MkdirAll(root, 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from := "11111111-1111-4111-8111-111111111112"
	to := "22222222-2222-4222-8222-222222222223"
	key := "33333333-3333-4333-8333-333333333334"
	destPath := filepath.Join(root, "dest.jsonl")
	destBody := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n", to, home) +
		fmt.Sprintf(`{"type":"custom_message","id":"opening","parentId":null,"customType":"oh-conversation-handoff","display":true,"content":"Synthetic","details":{"id":%q}}`+"\n", key)
	if err := os.WriteFile(destPath, []byte(destBody), 0600); err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC()
	link := handoffLink{From: from, To: to, Key: key, ContinuedTitle: "Kept open", Began: now.Format(time.RFC3339Nano)}
	state, err := loadVisibility(home)
	if err != nil || putHandoff(state, link) != nil || saveVisibility(home, state) != nil {
		t.Fatal("persist kept handoff")
	}
	wake := scheduledWake{ID: "wk_1234567890abcdef", AgentID: "pi:" + from, At: stamp(now.Add(time.Hour)), SetAt: stamp(now.Add(-time.Hour)), SetBy: "agent", Status: "pending", Note: "Synthetic reminder"}
	if err := saveWakes(home, wakesFile{SchemaVersion: 1, Wakes: []scheduledWake{wake}}, now); err != nil {
		t.Fatal(err)
	}
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{}}
	c.recoverHandoffs(context.Background())
	wakes, err := readWakes(home)
	if err != nil || len(wakes.Wakes) != 1 || wakes.Wakes[0].AgentID != "pi:"+from {
		t.Fatalf("recovery moved a kept source's wake: %+v %v", wakes.Wakes, err)
	}
}

func TestHandoffRecoveryRefusalMarksSourceContinued(t *testing.T) {
	home := t.TempDir()
	from := "11111111-1111-4111-8111-111111111113"
	to := "22222222-2222-4222-8222-222222222223"
	key := "33333333-3333-4333-8333-333333333335"
	link := handoffLink{From: from, To: to, Key: key}
	offer := handoffOffer{handoffOfferRequest: handoffOfferRequest{Key: key, Title: "Next phase", Preview: "Review", Prompt: "Synthetic opening"}}
	state, err := loadVisibility(home)
	if err != nil || putHandoff(state, link) != nil || putHandoffOffers(state, from, handoffOffers{Offer: &offer}) != nil || saveVisibility(home, state) != nil {
		t.Fatal("persist handoff")
	}
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{}}
	c.markRecoveryKept(link)
	after, err := loadVisibility(home)
	if err != nil || handoffAnnotation(after, from).ContinuedTitle != offer.Title {
		t.Fatalf("refused recovery did not mark continued: %v %+v", err, handoffAnnotation(after, from))
	}
	if stored, err := readHandoffOffers(after, from); err != nil || stored.Offer != nil {
		t.Fatalf("refused recovery left the offer live: %+v %v", stored, err)
	}
}

func TestHandoffRefusalBeforeClaimStopsNoProcess(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("start-delay", "2")
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, source := heldSettledSource(t, h, c, "Käynnistä palvelin")
	h.eventually("source has a running background process", func() bool {
		records, ok := source.rpc.archiveProcesses(context.Background())
		return ok && len(records) == 1 && records[0].ID == "proc_1a2b" && archiveProcessLive(records[0].Status)
	})
	const key = "22222222-2222-4222-8222-222222222234"
	handoffTestOffer(t, h, c, from, key)
	result := make(chan *httptest.ResponseRecorder, 1)
	go func() {
		result <- handoffStartRequest(t, c, from, key, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	}()
	h.eventually("successor starting before the claim", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		for id, s := range c.sessions {
			if id != from && s.handoffOpening && s.state == "starting" {
				src := c.sessions[from]
				return src != nil && src.handoff != nil && src.handoff.starting && !src.handoff.claimed
			}
		}
		return false
	})
	// The source becomes shared while the successor is starting: a shared
	// conversation no longer offers a personal handoff.
	c.memberMu.Lock()
	record := emptyMembership()
	record.Conversations["pi:"+from] = &membershipSettings{Cwd: source.cwd, Members: []memberRecord{}}
	if err := saveMembership(c.home, record); err != nil {
		c.memberMu.Unlock()
		t.Fatal(err)
	}
	c.memberMu.Unlock()
	h.setFile("start-delay", "")
	var started *httptest.ResponseRecorder
	select {
	case started = <-result:
	case <-time.After(15 * time.Second):
		t.Fatal("handoff start did not finish")
	}
	if started.Code != 409 || !strings.Contains(started.Body.String(), `"code":"handoff_unavailable"`) {
		t.Fatalf("shared-source handoff was not refused: %d %s", started.Code, started.Body.String())
	}
	if strings.Contains(started.Body.String(), "stopped_processes") {
		t.Fatalf("refusal reported stopped processes: %s", started.Body.String())
	}
	records, ok := source.rpc.archiveProcesses(context.Background())
	if !ok || len(records) != 1 || records[0].ID != "proc_1a2b" || !archiveProcessLive(records[0].Status) {
		t.Fatalf("refused continuation stopped the background process: %v %+v", ok, records)
	}
	state, err := loadVisibility(h.root)
	if err != nil || handoffAnnotation(state, from).To != "" {
		t.Fatalf("refused continuation left a handoff link: %+v %v", handoffAnnotation(state, from), err)
	}
}

func TestHandoffStopsTreeOnlyWrappedWaitAndNamesCommand(t *testing.T) {
	const runID = "01m53wnktnxb4w2xgdd79a66de"
	for _, tc := range []struct{ name, command string }{
		{"loop", "while true; do taskfleet run wait " + runID + " --ignore-context-notices; sleep 1; done"},
		{"sleep then exec", "sleep 2; exec taskfleet run wait " + runID + " --ignore-context-notices --output json"},
		{"script at its wait", "./wait-loop.sh"},
		{"wait then work", "taskfleet run wait " + runID + " --ignore-context-notices && ./build.sh"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := newHeldHarness(t)
			h.setFile("background", "1")
			h.setFile("background-wait-command", tc.command)
			h.setFile("background-wait-run-ids", runID)
			h.setFile("background-auto-wait", "1")
			c, stop := h.daemon()
			defer stop()
			if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
				t.Fatal(err)
			}
			from, _ := heldSettledSource(t, h, c, "Odota skriptillä")
			fake := newFakeArchiveTaskfleet(t, h.root)
			fake.setRuns([]map[string]any{handoffWaitRun(h.root, runID, from)})
			const key = "22222222-2222-4222-8222-222222222231"
			handoffTestOffer(t, h, c, from, key)
			started := handoffStartRequest(t, c, from, key, nil)
			if started.Code != 200 || !strings.Contains(started.Body.String(), `"stopped_processes"`) {
				t.Fatalf("tree-only wrapped wait asked or was not reported: %d %s", started.Code, started.Body.String())
			}
			openingLog, err := os.ReadFile(filepath.Join(h.root, "handoff-opening.log"))
			if err != nil {
				t.Fatal(err)
			}
			var opening struct {
				StoppedProcesses []struct {
					Name      string `json:"name"`
					Command   string `json:"command"`
					Directory string `json:"directory"`
				} `json:"stopped_processes"`
			}
			lines := strings.Split(strings.TrimSpace(string(openingLog)), "\n")
			if err := json.Unmarshal([]byte(lines[0]), &opening); err != nil || len(opening.StoppedProcesses) != 1 {
				t.Fatalf("opening dispatch: %s (%v)", openingLog, err)
			}
			stopped := opening.StoppedProcesses[0]
			if stopped.Command != tc.command || !strings.HasSuffix(stopped.Directory, filepath.Join("src", "project")) {
				t.Fatalf("successor was not told command and directory: %+v", stopped)
			}
		})
	}
}

func TestHandoffMixesWaitAndWorkAndNamesOnlyWorkWhenStopped(t *testing.T) {
	const runID = "01m53wnktnxb4w2xgdd79a66de"
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-wait-command", "taskfleet run wait "+runID+" --ignore-context-notices --output json")
	h.setFile("background-wait-run-ids", runID)
	h.setFile("background-extra", "1")
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Odota ja käännä")
	const key = "22222222-2222-4222-8222-222222222233"
	handoffTestOffer(t, h, c, from, key)
	refused := handoffStartRequest(t, c, from, key, nil)
	code, details := archiveRefusal(t, refused.Body.String())
	ids := archiveProcessIDs(details, "processes")
	if refused.Code != 409 || code != "process_stop_required" || len(ids) != 1 || ids[0] != "proc_2b3c" {
		t.Fatalf("mix refusal named the wait or lost the work: %d %v %s", refused.Code, ids, refused.Body.String())
	}
	started := handoffStartRequest(t, c, from, key, []archiveProcessStop{{ID: "proc_2b3c", Token: "pt_2"}})
	if started.Code != 200 || !strings.Contains(started.Body.String(), `"stopped_processes"`) {
		t.Fatalf("mix handoff: %d %s", started.Code, started.Body.String())
	}
	if strings.Contains(started.Body.String(), "proc_1a2b") || strings.Contains(started.Body.String(), "kääntäjä") {
		t.Fatalf("the stopped list named the pure wait: %s", started.Body.String())
	}
	h.eventually("source archived after opening proof", func() bool {
		state, err := loadVisibility(h.root)
		return err == nil && archiveFact(state, nil, "pi:"+from) == "archived"
	})
}

func handoffWaitRun(home, runID, creator string) map[string]any {
	return map[string]any{
		"run_id": runID, "kind": "spinoff", "title": "Worker", "status": "running",
		"agent_owner": "taskfleet", "source_repo": filepath.Join(home, "src", "project"),
		"created_at": "2026-11-29T08:00:00Z", "node_transcripts": []any{},
		"created_by_session": map[string]string{"harness": "pi", "session_id": creator},
	}
}

func TestHandoffNamesStoppedWaitsOnRunsThatDoNotMove(t *testing.T) {
	const parent = "01m53wnktnxb4w2xgdd79a66de"
	const other = "01m53wnktnxb4w2xgdd79a66df"
	for _, tc := range []struct{ name, operand string }{
		{"child of moved run", other},
		{"mixed moved and foreign", parent + " " + other},
		{"no ownership record", other},
		{"unresolved name", "release-worker"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := newHeldHarness(t)
			h.setFile("background", "1")
			command := "taskfleet run wait " + tc.operand + " --ignore-context-notices --output json"
			h.setFile("background-wait-command", command)
			c, stop := h.daemon()
			defer stop()
			if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
				t.Fatal(err)
			}
			from, _ := heldSettledSource(t, h, c, "Odota toisen ajoa")
			if tc.name == "child of moved run" || tc.name == "mixed moved and foreign" {
				fake := newFakeArchiveTaskfleet(t, h.root)
				child := handoffWaitRun(h.root, other, from)
				child["created_by_run_id"] = parent
				fake.setRuns([]map[string]any{handoffWaitRun(h.root, parent, from), child})
			}
			const key = "22222222-2222-4222-8222-222222222234"
			handoffTestOffer(t, h, c, from, key)
			started := handoffStartRequest(t, c, from, key, nil)
			if started.Code != 200 || strings.Contains(started.Body.String(), `"stopped_processes"`) {
				t.Fatalf("plain wait asked or was reported as stopped work: %d %s", started.Code, started.Body.String())
			}
			opening, err := os.ReadFile(filepath.Join(h.root, "handoff-opening.log"))
			if err != nil || !bytes.Contains(opening, []byte(command)) {
				t.Fatalf("opening did not name the non-moving wait command: %s (%v)", opening, err)
			}
		})
	}
}

func TestHandoffProcessEndingAfterTheQuestionNeedsNoAgreement(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Käynnistä ja lopeta")
	const key = "22222222-2222-4222-8222-222222222235"
	handoffTestOffer(t, h, c, from, key)
	first := handoffStartRequest(t, c, from, key, nil)
	code, details := archiveRefusal(t, first.Body.String())
	if first.Code != 409 || code != "process_stop_required" || !sortedStringContains(archiveProcessIDs(details, "processes"), "proc_1a2b") {
		t.Fatalf("first handoff refusal: %d %s", first.Code, first.Body.String())
	}
	h.setFile("background-state", "finished")
	// The person confirms with the token from the dialog; the process had
	// already ended, so nothing is stopped or named.
	second := handoffStartRequest(t, c, from, key, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}})
	if second.Code != 200 {
		t.Fatalf("handoff after process ended: %d %s", second.Code, second.Body.String())
	}
	if strings.Contains(second.Body.String(), `"stopped_processes"`) {
		t.Fatalf("ended process was named as stopped: %s", second.Body.String())
	}
	h.eventually("source archived after opening proof", func() bool {
		state, err := loadVisibility(h.root)
		return err == nil && archiveFact(state, nil, "pi:"+from) == "archived"
	})
}

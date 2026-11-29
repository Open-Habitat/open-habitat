//go:build linux

package daemon

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

func TestExternalPiAppendReachesTwoStreamsAndNativeHistory(t *testing.T) {
	home := t.TempDir()
	cwd := filepath.Join(home, "src", "fixture")
	root := filepath.Join(home, historyRoot)
	for _, path := range []string{cwd, root} {
		if err := os.MkdirAll(path, 0700); err != nil {
			t.Fatal(err)
		}
	}
	const id = "11111111-1111-4111-8111-111111111111"
	file := filepath.Join(root, "session.jsonl")
	if err := os.WriteFile(file, []byte(fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n", id, cwd)), 0600); err != nil {
		t.Fatal(err)
	}
	journal := newEventJournal()
	cfg := transport.Config{Home: home, UID: os.Geteuid()}
	ctx, cancel := context.WithCancel(context.Background())
	ready := make(chan bool, 1)
	finished := make(chan struct{})
	var initErr error
	go func() {
		defer close(finished)
		watchNativeHistoryWithInit(ctx, cfg, journal, ready, func(flags int) (int, error) {
			fd, err := unix.InotifyInit1(flags)
			initErr = err
			return fd, err
		})
	}()
	defer func() { cancel(); <-finished }()
	if !<-ready {
		// Inotify's per-UID instance limit also reports EMFILE. Only skip
		// that host limit, not a registration failure or a process FD leak.
		if errors.Is(initErr, unix.EMFILE) {
			if probe, err := os.Open("/dev/null"); err == nil {
				probe.Close()
				t.Skip("host inotify instances exhausted (EMFILE with file-descriptor headroom); native-read degradation covered separately")
			}
		}
		t.Fatalf("watcher could not start (inotify init: %v)", initErr)
	}
	cursor, _ := journal.watermark()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { journal.stream(w, r, func() bool { return true }) }))
	defer server.Close()
	clients := make([]*http.Response, 2)
	for i := range clients {
		req, err := http.NewRequest("GET", server.URL+"/api/v1/events?after="+cursor, nil)
		if err != nil {
			t.Fatal(err)
		}
		req.Host = "unix"
		clients[i], err = server.Client().Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer clients[i].Body.Close()
		if clients[i].StatusCode != 200 {
			t.Fatalf("client %d: %d", i, clients[i].StatusCode)
		}
	}
	f, err := os.OpenFile(file, os.O_APPEND|os.O_WRONLY, 0600)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.WriteString(`{"type":"message","id":"terminal_one","message":{"role":"user","content":"outside"}}` + "\n"); err != nil {
		t.Fatal(err)
	}
	if err = f.Close(); err != nil {
		t.Fatal(err)
	}
	for i, response := range clients {
		seen := make(chan string, 1)
		go func() {
			scanner := bufio.NewScanner(response.Body)
			for scanner.Scan() {
				if strings.HasPrefix(scanner.Text(), "data: ") {
					seen <- scanner.Text()
					return
				}
			}
		}()
		select {
		case frame := <-seen:
			if !strings.Contains(frame, `"kind":"snapshot.invalidated"`) || !strings.Contains(frame, `"agent_id":"pi:`+id+`"`) {
				t.Fatalf("client %d: %s", i, frame)
			}
		case <-time.After(3 * time.Second):
			t.Fatalf("client %d missed external append", i)
		}
	}
	sessions, err := nativeSessions(cfg)
	if err != nil || len(sessions) != 1 {
		t.Fatalf("discovery: %v %v", sessions, err)
	}
	native := readNativeSettled(sessions[0].path, cfg.UID)
	if native.state != "readable" || len(native.entries) != 1 || native.entries[0].Key != "terminal_one" {
		t.Fatalf("history after invalidation: %+v", native)
	}
	// A controller publication can race with the watcher. Only the controller
	// emits the keyed entry; the browser joins it by native key after reloading.
	journal.nativeEntry("pi:"+id, native.entries[0])
	journal.mu.Lock()
	entries := 0
	for _, frame := range journal.frames {
		if strings.Contains(string(frame), `"kind":"history.entry"`) {
			entries++
		}
	}
	journal.mu.Unlock()
	if entries != 1 {
		t.Fatalf("duplicate keyed entries: %d", entries)
	}
}

func TestSnapshotRaceSignalDoesNotBecomeAnotherNativeChange(t *testing.T) {
	j := newEventJournal()
	before := j.nativeGeneration()
	j.appendInvalidation("") // one actual native change
	generation := j.nativeGeneration()
	j.appendSnapshotRaceInvalidation(before)
	if got := j.nativeGeneration(); got != generation {
		t.Fatalf("race signal fed back into native generation: %d → %d", generation, got)
	}
	if cursor, _ := j.watermark(); !strings.HasSuffix(cursor, ":2") {
		t.Fatalf("race signal missing from replay: %s", cursor)
	}
}

// raceFrames returns the resources of the invalidations after sequence from.
func raceFrames(t *testing.T, j *eventJournal, from int) []map[string]string {
	t.Helper()
	j.mu.Lock()
	defer j.mu.Unlock()
	var out []map[string]string
	for _, frame := range j.frames[from:] {
		var event struct {
			Kind     string            `json:"kind"`
			Resource map[string]string `json:"resource"`
		}
		if err := json.Unmarshal(frame, &event); err != nil || event.Kind != "snapshot.invalidated" {
			t.Fatalf("unexpected frame %s", frame)
		}
		out = append(out, event.Resource)
	}
	return out
}

// A snapshot that raced one conversation's writes names that conversation,
// so a page reads that history again and not every one it holds.
func TestSnapshotRaceSignalNamesTheChangedAgents(t *testing.T) {
	const a, b = "pi:11111111-1111-4111-8111-111111111111", "pi:22222222-2222-4222-8222-222222222222"
	j := newEventJournal()
	j.appendInvalidation(a) // before the snapshot: not its race
	before := j.nativeGeneration()
	j.appendInvalidation(b)
	j.nativeEntry(a, historyEntry{Key: "e1", Kind: "user"})
	j.appendInvalidation(b)
	from := len(j.frames)
	j.appendSnapshotRaceInvalidation(before)
	got := raceFrames(t, j, from)
	if len(got) != 2 || got[0]["agent_id"] != a || got[1]["agent_id"] != b {
		t.Fatalf("race notices %v, want one each for %s and %s", got, a, b)
	}

	// A change that named no agent still reaches every history.
	before = j.nativeGeneration()
	j.appendInvalidation(a)
	j.appendWorkspaceChange(map[string]any{"workspace_id": "ws_example123"}, "")
	from = len(j.frames)
	j.appendSnapshotRaceInvalidation(before)
	if got := raceFrames(t, j, from); len(got) != 1 || got[0]["agent_id"] != "" || got[0]["scope"] != "user" {
		t.Fatalf("race after a global change %v, want one global notice", got)
	}

	// So do more changed agents than one snapshot names one by one.
	before = j.nativeGeneration()
	for i := 0; i <= raceAgentLimit; i++ {
		j.appendInvalidation(fmt.Sprintf("pi:33333333-3333-4333-8333-%012d", i))
	}
	from = len(j.frames)
	j.appendSnapshotRaceInvalidation(before)
	if got := raceFrames(t, j, from); len(got) != 1 || got[0]["scope"] != "user" {
		t.Fatalf("race after %d agents %v, want one global notice", raceAgentLimit+1, got)
	}

	// No change during the snapshot leaves no notice.
	from = len(j.frames)
	j.appendSnapshotRaceInvalidation(j.nativeGeneration())
	if got := raceFrames(t, j, from); len(got) != 0 {
		t.Fatalf("unraced snapshot left %v", got)
	}
}

func TestWatcherInitFailureLeavesValidNativeHistoryReadable(t *testing.T) {
	home := t.TempDir()
	root := filepath.Join(home, historyRoot)
	if err := os.MkdirAll(root, 0700); err != nil {
		t.Fatal(err)
	}
	const id = "11111111-1111-4111-8111-111111111111"
	file := filepath.Join(root, "session.jsonl")
	content := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n"+`{"type":"message","id":"one","message":{"role":"user","content":"available"}}`+"\n", id, home)
	if err := os.WriteFile(file, []byte(content), 0600); err != nil {
		t.Fatal(err)
	}
	cfg := transport.Config{Home: home, UID: os.Geteuid()}
	journal := newEventJournal()
	ready := make(chan bool, 1)
	watchNativeHistoryWithInit(context.Background(), cfg, journal, ready, func(int) (int, error) { return -1, unix.EMFILE })
	if <-ready {
		t.Fatal("unexpected watcher readiness")
	}
	sessions, err := nativeSessions(cfg)
	if err != nil || len(sessions) != 1 {
		t.Fatalf("native discovery unavailable: %v %v", sessions, err)
	}
	native := readNativeSettled(sessions[0].path, cfg.UID)
	if native.state != "readable" || len(native.entries) != 1 {
		t.Fatalf("native read broken by watcher failure: %+v", native)
	}
	if cursor, _ := journal.watermark(); strings.HasSuffix(cursor, ":0") {
		t.Fatal("failure did not invalidate cached views")
	}
}

func TestHistoryWatcherFailureDoesNotBreakNativeReads(t *testing.T) {
	home := t.TempDir()
	if err := os.Symlink(t.TempDir(), filepath.Join(home, ".pi")); err != nil {
		t.Fatal(err)
	}
	journal := newEventJournal()
	ready := make(chan bool, 1)
	watchNativeHistory(context.Background(), transport.Config{Home: home, UID: os.Geteuid()}, journal, ready)
	if <-ready {
		t.Fatal("followed history symlink")
	}
	if _, err := nativeSessions(transport.Config{Home: home, UID: os.Geteuid()}); err == nil {
		t.Fatal("unsafe history readable")
	}
	if cursor, _ := journal.watermark(); strings.HasSuffix(cursor, ":0") {
		t.Fatal("missing failure invalidation")
	}
}

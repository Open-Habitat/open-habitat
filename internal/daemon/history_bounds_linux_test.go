//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

type lockedLog struct {
	mu sync.Mutex
	b  bytes.Buffer
}

func (l *lockedLog) Write(p []byte) (int, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.b.Write(p)
}

// records returns the history_discovery records of one synthetic user;
// other tests' daemons may log to the same writer meanwhile.
func (l *lockedLog) records(t *testing.T, user string) []map[string]any {
	t.Helper()
	l.mu.Lock()
	defer l.mu.Unlock()
	var out []map[string]any
	for _, line := range strings.Split(strings.TrimSpace(l.b.String()), "\n") {
		if line == "" {
			continue
		}
		var r map[string]any
		if err := json.Unmarshal([]byte(line), &r); err != nil {
			t.Fatalf("not JSONL: %q", line)
		}
		if r["event"] == "history_discovery" && r["user"] == user {
			out = append(out, r)
		}
	}
	return out
}

func captureHistoryLog(t *testing.T, limits historyLimits) *lockedLog {
	t.Helper()
	log := &lockedLog{}
	historyBoundState.Lock()
	prev := historyBoundState.out
	historyBoundState.out = log
	historyBoundState.Unlock()
	historyLimitsOverride.Store(&limits)
	t.Cleanup(func() {
		historyLimitsOverride.Store(nil)
		historyBoundState.Lock()
		historyBoundState.out = prev
		historyBoundState.Unlock()
	})
	return log
}

// writeBoundSession writes one Pi session file in dir and sets its mtime; the
// directory's own mtime is set by the caller after its files exist.
func writeBoundSession(t *testing.T, dir string, n int, at time.Time) string {
	t.Helper()
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	id := fmt.Sprintf("11111111-1111-4111-8111-%012d", n)
	path := filepath.Join(dir, fmt.Sprintf("2026-12-01T00-00-00_%s.jsonl", id))
	if err := os.WriteFile(path, []byte(`{"type":"session","version":3,"id":"`+id+`","cwd":"/synthetic/w`+fmt.Sprint(n)+`"}`+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Chtimes(path, at, at); err != nil {
		t.Fatal(err)
	}
	return id
}

func setMtime(t *testing.T, path string, at time.Time) {
	t.Helper()
	if err := os.Chtimes(path, at, at); err != nil {
		t.Fatal(err)
	}
}

// The reported outage: one directory per worker worktree crossed the former
// 512-directory bound and every discovery failed. Past it, every
// conversation is found, including a long-lived one whose directory has had
// no new session for longer than all the workers have run.
func TestHistoryDiscoveryPastFormerDirectoryBound(t *testing.T) {
	log := captureHistoryLog(t, defaultHistoryLimits)
	home := t.TempDir()
	root := filepath.Join(home, historyRoot)
	base := time.Now().Add(-48 * time.Hour)
	const workers = 600
	for i := 0; i < workers; i++ {
		dir := filepath.Join(root, fmt.Sprintf("--synthetic-worktree-%04d--", i))
		writeBoundSession(t, dir, i, base.Add(time.Duration(i)*time.Minute))
		setMtime(t, dir, base.Add(time.Duration(i)*time.Minute))
	}
	homeDir := filepath.Join(root, "--synthetic-home--")
	longLived := writeBoundSession(t, homeDir, workers, time.Now())
	setMtime(t, homeDir, base.Add(-24*time.Hour))
	sessions, err := nativeSessions(transport.Config{Home: home, UID: os.Getuid(), Username: "synthetic-many"})
	if err != nil || len(sessions) != workers+1 {
		t.Fatalf("discovery past the former bound: %d sessions, %v", len(sessions), err)
	}
	found := false
	for _, s := range sessions {
		found = found || s.id == longLived
	}
	if !found {
		t.Fatal("long-lived conversation in a stale directory lost")
	}
	if r := log.records(t, "synthetic-many"); len(r) != 0 {
		t.Fatalf("complete discovery logged an omission: %v", r)
	}
}

// Past every bound, discovery answers with the newest conversations and the
// log names the bounds and counts, never a path.
func TestHistoryDiscoveryKeepsNewestPastBounds(t *testing.T) {
	log := captureHistoryLog(t, historyLimits{dirs: 3, files: 4, entries: 1000})
	home := t.TempDir()
	root := filepath.Join(home, historyRoot)
	base := time.Now().Add(-time.Hour)
	ids := map[int]string{}
	// Six directories of two files; directory d and its files are newer
	// than d-1's.
	for d := 0; d < 6; d++ {
		dir := filepath.Join(root, fmt.Sprintf("w%d", d))
		for f := 0; f < 2; f++ {
			n := d*2 + f
			ids[n] = writeBoundSession(t, dir, n, base.Add(time.Duration(n)*time.Minute))
		}
		setMtime(t, dir, base.Add(time.Duration(d)*time.Minute))
	}
	cfg := transport.Config{Home: home, UID: os.Getuid(), Username: "synthetic-bounded"}
	sessions, err := nativeSessions(cfg)
	if err != nil {
		t.Fatalf("bound failed discovery: %v", err)
	}
	// The three newest directories hold files 6..11; the four newest of
	// those are 8..11.
	got := map[string]bool{}
	for _, s := range sessions {
		got[s.id] = true
	}
	if len(got) != 4 {
		t.Fatalf("kept %d sessions, want 4", len(got))
	}
	for n := 8; n < 12; n++ {
		if !got[ids[n]] {
			t.Fatalf("newest session %d omitted: %v", n, got)
		}
	}
	records := log.records(t, "synthetic-bounded")
	if len(records) != 1 {
		t.Fatalf("want one record, got %v", records)
	}
	r := records[0]
	for key, want := range map[string]any{"outcome": "partial", "reasons": "directories,files", "omitted_directories": float64(3), "omitted_files": float64(2), "limit_directories": float64(3), "limit_files": float64(4), "level": "WARN"} {
		if r[key] != want {
			t.Fatalf("%s: %v", key, r)
		}
	}
	line, _ := json.Marshal(r)
	if strings.Contains(string(line), home) || strings.Contains(string(line), "w5") || strings.Contains(string(line), "synthetic/") {
		t.Fatalf("record carries a path: %s", line)
	}
	// A poll of the same state does not repeat the line; a return within the
	// bounds is logged once.
	if _, err := nativeSessions(cfg); err != nil {
		t.Fatal(err)
	}
	if n := len(log.records(t, "synthetic-bounded")); n != 1 {
		t.Fatalf("repeated record: %d", n)
	}
	historyLimitsOverride.Store(&historyLimits{dirs: 10, files: 20, entries: 1000})
	if s, err := nativeSessions(cfg); err != nil || len(s) != 12 {
		t.Fatalf("within bounds: %d %v", len(s), err)
	}
	records = log.records(t, "synthetic-bounded")
	if len(records) != 2 || records[1]["outcome"] != "complete" {
		t.Fatalf("no recovery record: %v", records)
	}
}

// The entry bound stops listing a huge directory; what was read still
// answers, and an unreadable subdirectory is skipped rather than failing
// every conversation.
func TestHistoryDiscoveryEntryBoundAndUnreadableDirectory(t *testing.T) {
	root := filepath.Join(t.TempDir(), "sessions")
	now := time.Now()
	for i := 0; i < 20; i++ {
		writeBoundSession(t, root, i, now)
	}
	paths, om, err := sessionFilePaths(root, historyLimits{dirs: 10, files: 100, entries: 5})
	if err != nil || !om.Listing || len(paths) != 5 || om.reasons() != "entries" {
		t.Fatalf("entry bound: %d paths, %+v, %v", len(paths), om, err)
	}
	if os.Geteuid() == 0 {
		t.Skip("root reads a mode-000 directory")
	}
	closed := filepath.Join(root, "closed")
	writeBoundSession(t, closed, 99, now)
	if err := os.Chmod(closed, 0); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chmod(closed, 0700) })
	paths, om, err = sessionFilePaths(root, defaultHistoryLimits)
	if err != nil || len(paths) != 20 || om.Unreadable != 1 || om.Dirs != 0 || om.Files != 0 {
		t.Fatalf("unreadable directory: %d paths, %+v, %v", len(paths), om, err)
	}
	// Paths keep the walk's order: a directory's entries by name.
	a, b := filepath.Join(root, "a"), filepath.Join(root, "a-b")
	writeBoundSession(t, a, 200, now)
	writeBoundSession(t, b, 201, now)
	paths, _, _ = sessionFilePaths(root, defaultHistoryLimits)
	ia, ib := -1, -1
	for i, p := range paths {
		if strings.HasPrefix(p, a+"/") {
			ia = i
		}
		if strings.HasPrefix(p, b+"/") {
			ib = i
		}
	}
	if ia < 0 || ib < 0 || ia > ib {
		t.Fatalf("walk order lost: %d %d", ia, ib)
	}
}

// Past the watch bound the watcher still starts, watching the most recently
// active directories, including a stale directory whose conversation is
// still being written, and a change there still reaches the journal.
func TestHistoryWatcherPastWatchBound(t *testing.T) {
	home := t.TempDir()
	root := filepath.Join(home, historyRoot)
	base := time.Now().Add(-48 * time.Hour)
	const workers = historyWatchBound + 88
	for i := 0; i < workers; i++ {
		dir := filepath.Join(root, fmt.Sprintf("--synthetic-worktree-%04d--", i))
		writeBoundSession(t, dir, i, base.Add(time.Duration(i)*time.Minute))
		setMtime(t, dir, base.Add(time.Duration(i)*time.Minute))
	}
	stale := filepath.Join(root, "--synthetic-home--")
	file := filepath.Join(stale, "2026-12-01T00-00-00_11111111-1111-4111-8111-999999999999.jsonl")
	writeBoundSession(t, stale, 999999999999, time.Now())
	setMtime(t, stale, base.Add(-24*time.Hour))
	dirs, partial, err := sessionWatchDirs(root, historyWatchBound-1)
	if err != nil || !partial || len(dirs) != historyWatchBound-1 || dirs[0] != stale {
		t.Fatalf("watch choice: %d dirs, first %v, %v", len(dirs), dirs[:1], err)
	}
	for _, d := range dirs {
		if strings.HasSuffix(d, "-0000--") {
			t.Fatal("oldest directory watched before newer ones")
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	journal := newEventJournal()
	ready := make(chan bool, 1)
	done := make(chan struct{})
	go func() {
		defer close(done)
		watchNativeHistory(ctx, transport.Config{Home: home, UID: os.Geteuid()}, journal, ready)
	}()
	if !<-ready {
		t.Fatal("watcher refused a tree past its bound")
	}
	before := journal.nativeGeneration()
	f, err := os.OpenFile(file, os.O_APPEND|os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	_, _ = f.WriteString(`{"type":"message","id":"one","message":{"role":"user","content":"live"}}` + "\n")
	_ = f.Close()
	deadline := time.Now().Add(5 * time.Second)
	for journal.nativeGeneration() == before {
		if time.Now().After(deadline) {
			t.Fatal("append in a stale directory did not reach the journal")
		}
		time.Sleep(20 * time.Millisecond)
	}
	cancel()
	<-done
}

// A directory left out of a partial watch set is watched once it becomes
// active, without any directory event to trigger a rebuild.
func TestHistoryWatcherRanksPartialSetAgain(t *testing.T) {
	prev := historyWatchRerank.Swap(int64(10 * time.Millisecond))
	t.Cleanup(func() { historyWatchRerank.Store(prev) })
	home := t.TempDir()
	root := filepath.Join(home, historyRoot)
	base := time.Now().Add(-48 * time.Hour)
	for i := 0; i < historyWatchBound+8; i++ {
		dir := filepath.Join(root, fmt.Sprintf("--synthetic-worktree-%04d--", i))
		writeBoundSession(t, dir, i+1, base.Add(time.Duration(i+1)*time.Minute))
		setMtime(t, dir, base.Add(time.Duration(i+1)*time.Minute))
	}
	stale := filepath.Join(root, "--synthetic-worktree-0000--")
	file := filepath.Join(stale, fmt.Sprintf("2026-12-01T00-00-00_11111111-1111-4111-8111-%012d.jsonl", 1))
	if dirs, _, _ := sessionWatchDirs(root, historyWatchBound-1); len(dirs) != historyWatchBound-1 || dirs[len(dirs)-1] == stale {
		t.Fatal("oldest directory unexpectedly watched")
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	journal := newEventJournal()
	ready := make(chan bool, 1)
	done := make(chan struct{})
	go func() {
		defer close(done)
		watchNativeHistory(ctx, transport.Config{Home: home, UID: os.Geteuid()}, journal, ready)
	}()
	if !<-ready {
		t.Fatal("watcher did not start")
	}
	// Let any start-up rerank settle, then write in the unwatched directory.
	time.Sleep(1200 * time.Millisecond)
	before := journal.nativeGeneration()
	f, err := os.OpenFile(file, os.O_APPEND|os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	_, _ = f.WriteString(`{"type":"message","id":"one","message":{"role":"user","content":"live"}}` + "\n")
	_ = f.Close()
	deadline := time.Now().Add(5 * time.Second)
	for journal.nativeGeneration() == before {
		if time.Now().After(deadline) {
			t.Fatal("write in a newly active directory never reached the journal")
		}
		time.Sleep(20 * time.Millisecond)
	}
	cancel()
	<-done
}

// A kept file cannot prove its ID unique when an omitted file names the
// same ID, so discovery refuses it as it refuses any duplicate.
func TestHistoryDiscoveryRefusesIDDuplicatedPastBound(t *testing.T) {
	captureHistoryLog(t, historyLimits{dirs: 10, files: 2, entries: 1000})
	home := t.TempDir()
	root := filepath.Join(home, historyRoot)
	now := time.Now()
	writeBoundSession(t, filepath.Join(root, "old"), 7, now.Add(-time.Hour))
	dup := writeBoundSession(t, filepath.Join(root, "new"), 7, now)
	other := writeBoundSession(t, filepath.Join(root, "other"), 8, now.Add(-time.Minute))
	sessions, err := nativeSessions(transport.Config{Home: home, UID: os.Getuid(), Username: "synthetic-dup"})
	if err != nil || len(sessions) != 2 {
		t.Fatalf("%d sessions, %v", len(sessions), err)
	}
	for _, s := range sessions {
		switch s.id {
		case dup:
			if s.state != "unavailable" || s.cwd != "" {
				t.Fatalf("duplicate past the bound routable: %+v", s)
			}
		case other:
			if s.state != "readable" {
				t.Fatalf("unrelated session refused: %+v", s)
			}
		default:
			t.Fatalf("unexpected session %s", s.id)
		}
	}
}

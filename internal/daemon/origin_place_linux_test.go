//go:build linux

package daemon

import (
	"errors"
	"os"
	"testing"

	"github.com/open-habitat/open-habitat/internal/core"
)

func TestSiblingPlaceContinuesExistingBrowserOrigin(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("requires nonroot lock owner")
	}
	f := newWorktreeFixture(t)
	f.git(f.src("app"), "worktree", "add", "-qb", "side", f.src("side"))
	const id = "11111111-1111-4111-8111-111111111111"
	const message = `{"type":"message","id":"m1","parentId":null,"timestamp":"2026-10-16T10:00:01.000Z","message":{"role":"user","content":[{"type":"text","text":"Synthetic request"}]}}`
	writeSession(t, f.cfg.Home, id, f.src("side"), message)
	oldID := workspaceIDOf(f.cfg, Workspace{Name: "side"})
	mark := func(workspace, cwd string) {
		t.Helper()
		owner, err := acquirePiOwnership(f.cfg.Home, id)
		if err != nil {
			t.Fatal(err)
		}
		defer owner.release()
		if err := owner.markBrowser(workspace, cwd); err != nil {
			t.Fatal(err)
		}
	}
	mark(oldID, f.src("side"))
	c := f.c
	c.discover = Discover
	c.runtime = &core.PiRuntimeConfig{Node: "/bin/sh", Entry: "/bin/fake", Manifest: "/bin/fake"}
	c.writerProc = t.TempDir()
	c.fixture = true
	proof := func() string {
		t.Helper()
		owner, _, ws, _, _, _, result := c.continuationProof(id)
		if ws != nil {
			ws.Close()
		}
		if owner != nil {
			owner.release()
		}
		return result
	}
	if ws, _, err := c.workspaceFD(oldID); err == nil {
		ws.Close()
		t.Fatal("former ID became a general workspace alias")
	}
	if got := proof(); got != "eligible" {
		t.Fatalf("existing origin: %s", got)
	}
	if _, err := c.resumableOrigin(id); err != nil {
		t.Fatal(err)
	}
	if origin, err := peekBrowserOrigin(f.cfg.Home, id); err != nil || origin.Workspace != oldID {
		t.Fatalf("read-only proof rewrote origin: %+v %v", origin, err)
	}
	doc := f.snapshot()
	found := false
	for _, raw := range doc["agents"].([]any) {
		a := raw.(map[string]any)
		if a["agent_id"] == "pi:"+id {
			found = true
			if a["control"] != "transfer_possible" || a["workspace_id"] != f.id || a["worktree_id"] == nil {
				t.Fatalf("existing conversation not resumable under repository: %v", a)
			}
		}
	}
	if !found {
		t.Fatal("existing conversation disappeared")
	}

	// Holding the native ownership lock still prevents admission through fallback.
	owner, err := acquirePiOwnership(f.cfg.Home, id)
	if err != nil {
		t.Fatal(err)
	}
	if got := proof(); got != "writer_present" {
		t.Fatalf("ownership bypass: %s", got)
	}
	owner.release()

	foreign := f.cfg
	foreign.Subject = "another-synthetic-person"
	for _, bad := range []browserOrigin{
		{Workspace: workspaceIDOf(f.cfg, Workspace{Name: "unrelated"}), Cwd: f.src("side")},
		{Workspace: workspaceIDOf(foreign, Workspace{Name: "side"}), Cwd: f.src("side")},
		{Workspace: oldID, Cwd: f.src("app")},
		{Workspace: oldID, Cwd: t.TempDir()},
	} {
		mark(bad.Workspace, bad.Cwd)
		if got := proof(); got == "eligible" {
			t.Fatalf("unrelated origin admitted: %+v", bad)
		}
	}
	// An otherwise valid origin may not select another checkout's native history.
	mark(oldID, f.src("side"))
	writeSession(t, f.cfg.Home, id, f.src("app"), message)
	if got := proof(); got == "eligible" {
		t.Fatal("native history cwd mismatch admitted")
	}
	writeSession(t, f.cfg.Home, id, f.src("side"), message)
	mkdir(t, f.src("side/.agent-host"))
	put(t, f.src("side/.agent-host/workspace.json"), `{"schema_version":1,"workspace_id":"ws_customside"}`)
	if got := proof(); got == "eligible" {
		t.Fatal("name ID bypassed checkout metadata ID")
	}
	mark("ws_customside", f.src("side"))
	if got := proof(); got != "eligible" {
		t.Fatalf("metadata origin: %s", got)
	}
}

func TestSiblingPlaceResumeAdoptsCanonicalOrigin(t *testing.T) {
	f := newWorktreeFixture(t)
	f.git(f.src("app"), "worktree", "add", "-qb", "side", f.src("side"))
	const id = "22222222-2222-4222-8222-222222222222"
	path := writeSession(t, f.cfg.Home, id, f.src("side"), `{"type":"message","id":"m1","parentId":null,"timestamp":"2026-10-16T10:00:01.000Z","message":{"role":"user","content":[{"type":"text","text":"Synthetic request"}]}}`)
	before, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	oldID := workspaceIDOf(f.cfg, Workspace{Name: "side"})
	owner, err := acquirePiOwnership(f.cfg.Home, id)
	if err != nil {
		t.Fatal(err)
	}
	if err := owner.markBrowser(oldID, f.src("side")); err != nil {
		t.Fatal(err)
	}
	owner.release()
	h := newHeldHarness(t)
	h.root, h.cfg = f.cfg.Home, f.cfg
	c, stop := h.daemon()
	defer stop()
	exited := make(chan struct{})
	close(exited)
	old := &conversation{id: id, workspace: oldID, cwd: f.src("side"), owner: owner, rpc: &piRPC{exited: exited}, state: "stopped"}
	c.mu.Lock()
	c.sessions[id] = old
	c.mu.Unlock()
	runtime := c.runtime
	broken := *runtime
	broken.Node = "/nonexistent-synthetic-pi"
	c.runtime = &broken
	if _, problem := c.resume(id, old, startWake); problem != "source_unavailable" {
		t.Fatalf("launch failure: %s", problem)
	}
	originAfterFailure, err := peekBrowserOrigin(f.cfg.Home, id)
	if err != nil || old.workspace == oldID || originAfterFailure.Workspace != old.workspace {
		t.Fatalf("failed launch stranded handle: %s %+v %v", old.workspace, originAfterFailure, err)
	}
	c.runtime = runtime
	s, problem := c.resume(id, old, startWake)
	if problem != "" {
		t.Fatalf("retry after launch failure: %s", problem)
	}
	_, _, places, _ := conversationPlaces(f.cfg, f.cfg.Home, Discover(f.cfg), nil, false)
	want := places[f.src("side")].ID
	c.mu.Lock()
	got := s.workspace
	c.mu.Unlock()
	origin, err := peekBrowserOrigin(f.cfg.Home, id)
	if got != want || err != nil || origin.Workspace != want || origin.Cwd != f.src("side") {
		t.Fatalf("origin/handle not canonical: %s %+v %v; want %s", got, origin, err, want)
	}
	// The transition changes only the origin marker, never the native history
	// header or which checkout is launched.
	after, err := os.ReadFile(path)
	if err != nil || len(after) < len(before) || string(after[:len(before)]) != string(before) {
		t.Fatal("native history changed during identity transition")
	}
}

// Faults simulate a write with uncertain durability and a torn replacement,
// on the real held lock inode. No second writer or new lock file is introduced.
type faultyOriginMarker struct {
	*piOwnership
	fault string
	calls int
}

func (m *faultyOriginMarker) markBrowser(workspace, cwd string) error {
	m.calls++
	if m.calls != 1 {
		return m.piOwnership.markBrowser(workspace, cwd)
	}
	if m.fault == "sync" {
		if err := m.piOwnership.markBrowser(workspace, cwd); err != nil {
			return err
		}
	} else {
		if err := m.file.Truncate(0); err != nil {
			return err
		}
		if _, err := m.file.WriteAt([]byte(`{"workspace":`), 0); err != nil {
			return err
		}
	}
	return errors.New("synthetic marker I/O failure")
}

func TestSiblingOriginNormalizationWriteFailures(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("requires nonroot lock owner")
	}
	for _, fault := range []string{"sync", "torn"} {
		t.Run(fault, func(t *testing.T) {
			home := t.TempDir()
			owner, err := acquirePiOwnership(home, ownershipTestID)
			if err != nil {
				t.Fatal(err)
			}
			defer owner.release()
			before := browserOrigin{Workspace: "ws_former123", Cwd: home + "/src/side"}
			if err := owner.markBrowser(before.Workspace, before.Cwd); err != nil {
				t.Fatal(err)
			}
			origin := continuationOrigin{browserOrigin: before, resolvedWorkspace: "ws_current123"}
			old := &conversation{workspace: before.Workspace, cwd: before.Cwd}
			marker := &faultyOriginMarker{piOwnership: owner, fault: fault}
			if err := normalizeContinuationOrigin(marker, &origin, old); err == nil {
				t.Fatal("I/O error suppressed")
			}
			observed, err := owner.browserOrigin()
			if err != nil || old.workspace != observed.Workspace || observed.Cwd != before.Cwd {
				t.Fatalf("marker and handle diverged: %s %+v %v", old.workspace, observed, err)
			}
			if fault == "torn" && observed != before {
				t.Fatalf("old marker not restored: %+v", observed)
			}
			if fault == "sync" && observed.Workspace != "ws_current123" {
				t.Fatalf("completed write not observed: %+v", observed)
			}
		})
	}
}

//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

const spinoffFixtureID = "01m521vczarx5bkx086n64t1t2"
const spinoffSession = "11111111-1111-4111-8111-111111111111"
const spinoffParent = "22222222-2222-4222-8222-222222222222"

func spinoffFixture(t *testing.T) (transport.Config, spinoffNode) {
	t.Helper()
	home := t.TempDir()
	cfg := transport.Config{Home: home, UID: os.Getuid(), Provider: "github", Subject: "42"}
	attempt := 0
	n := spinoffNode{NodeID: "n-0001", Harness: "pi", SessionID: spinoffSession, Attempt: &attempt, OriginalCwd: "/invented/removed-checkout", Worktree: "/invented/removed-checkout", Support: "supported", Original: spinoffTranscriptPath{Anchor: "run-root", Path: strptr("evidence/n-0001/pi-session.original.jsonl"), Availability: "available"}, Live: spinoffTranscriptPath{Anchor: "state-root", Path: strptr(".creating/pi-sessions/" + spinoffFixtureID + "/worker.jsonl"), Availability: "available"}}
	return cfg, n
}
func strptr(s string) *string { return &s }
func writeSpinoffFile(t *testing.T, cfg transport.Config, path, session, cwd string) {
	t.Helper()
	p := filepath.Join(cfg.Home, ".taskfleet", path)
	if e := os.MkdirAll(filepath.Dir(p), 0700); e != nil {
		t.Fatal(e)
	}
	b := fmt.Sprintf("{\"type\":\"session\",\"version\":3,\"id\":%q,\"cwd\":%q}\n{\"id\":\"msg-1\",\"type\":\"message\",\"parentId\":null,\"message\":{\"role\":\"assistant\",\"content\":[{\"type\":\"text\",\"text\":\"Archived answer\"}]}}\n", session, cwd)
	if e := os.WriteFile(p, []byte(b), 0600); e != nil {
		t.Fatal(e)
	}
}
func TestSpinoffTranscriptConfinement(t *testing.T) {
	for _, mode := range []string{"archive", "live", "wrong-session", "wrong-cwd", "symlink", "parent-symlink", "escape", "foreign-owner"} {
		t.Run(mode, func(t *testing.T) {
			cfg, n := spinoffFixture(t)
			path := filepath.Join("runs", spinoffFixtureID, *n.Original.Path)
			if mode == "live" {
				path = *n.Live.Path
				n.Original.Availability = "missing"
			}
			session, cwd := n.SessionID, n.OriginalCwd
			if mode == "wrong-session" {
				session = spinoffParent
			}
			if mode == "wrong-cwd" {
				cwd = "/different/checkout"
			}
			writeSpinoffFile(t, cfg, path, session, cwd)
			expected := "unavailable"
			if mode == "archive" || mode == "live" {
				expected = "available"
			}
			if mode == "escape" {
				n.Original.Path = strptr("../../../../secret.jsonl")
			}
			target := filepath.Join(cfg.Home, ".taskfleet", path)
			if mode == "symlink" {
				b, _ := os.ReadFile(target)
				outside := filepath.Join(cfg.Home, "outside")
				_ = os.WriteFile(outside, b, 0600)
				_ = os.Remove(target)
				_ = os.Symlink(outside, target)
			}
			if mode == "parent-symlink" {
				dir := filepath.Dir(target)
				_ = os.Rename(dir, dir+"-moved")
				_ = os.Symlink(dir+"-moved", dir)
			}
			if mode == "foreign-owner" {
				cfg.UID = os.Getuid() + 1
			}
			got := readSpinoffTranscript(cfg, spinoffFixtureID, "", n)
			if got.Availability != expected {
				t.Fatalf("%s: %+v", mode, got)
			}
			if expected == "available" && (len(got.Entries) != 1 || got.Entries[0].Blocks[0].Text != "Archived answer") {
				t.Fatalf("lost native content: %+v", got)
			}
		})
	}
}
func TestSpinoffAttributionAndReadOnlyHTTP(t *testing.T) {
	cfg, n := spinoffFixture(t)
	parent := nativeSession{id: spinoffParent, cwd: "/invented/source", state: "readable"}
	creator := struct {
		Harness   string `json:"harness"`
		SessionID string `json:"session_id"`
	}{"pi", spinoffParent}
	run := nativeSpinoff{ID: spinoffFixtureID, Kind: "spinoff", Title: "Fixture child", Status: "running", SourceRepo: "/invented/sibling", Creator: &creator, Nodes: []spinoffNode{n}, CreatedAt: "2026-10-16T10:00:00Z"}
	for _, mode := range []string{"match", "other-session", "other-workspace", "relative-repo", "nested", "other-kind", "malformed-id"} {
		t.Run(mode, func(t *testing.T) {
			r := run
			c := creator
			r.Creator = &c
			want := false
			switch mode {
			case "match":
				want = true
			case "other-session":
				c.SessionID = spinoffSession
			case "other-workspace":
				r.SourceRepo = "/elsewhere"
				want = true
			case "relative-repo":
				r.SourceRepo = "."
			case "nested":
				r.CreatorRun = strptr(spinoffFixtureID)
			case "other-kind":
				r.Kind = "unknown-kind"
			case "malformed-id":
				r.ID = "--help"
			}
			if belongsSpinoff(r, parent) != want {
				t.Fatal("incorrect grouping")
			}
		})
	}
	for _, kind := range []string{"research", "technical-decision", "fan-out"} {
		r := run
		r.Kind = kind
		if !belongsSpinoff(r, parent) {
			t.Fatalf("direct native worker kind hidden: %s", kind)
		}
	}
	caller := run
	caller.AgentOwner = "caller"
	if belongsSpinoff(caller, parent) {
		t.Fatal("caller-owned run treated as Taskfleet worker")
	}
	bin := filepath.Join(cfg.Home, ".local", "bin", "taskfleet")
	if e := os.MkdirAll(filepath.Dir(bin), 0700); e != nil {
		t.Fatal(e)
	}
	b, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": []nativeSpinoff{run}}})
	run.Manifest.Selection.Profile = "fixture-profile"
	run.Report.Reason = "Synthetic merge conflict"
	run.WorktreePath = "/invented/worker-checkout"
	detail, _ := json.Marshal(map[string]any{"schema_version": 1, "data": run})
	script := "#!/bin/sh\nfor arg; do [ \"$arg\" != --repo ] || exit 1; done\ncase \"$1\" in version) printf '%s' '{\"schema_version\":1,\"data\":{\"version\":\"0.15.0\"}}';; *) if [ \"$2\" = show ]; then printf '%s' '" + string(detail) + "'; else printf '%s' '" + string(b) + "'; fi;; esac\n"
	if e := os.WriteFile(bin, []byte(script), 0700); e != nil {
		t.Fatal(e)
	}
	t.Setenv("PATH", filepath.Dir(bin))
	h := historyHandlerWithReader(cfg, func(*http.Request) bool { return true }, func(transport.Config) ([]nativeSession, error) { return []nativeSession{parent}, nil })
	for _, method := range []string{"GET", "POST", "DELETE"} {
		w := httptest.NewRecorder()
		r := httptest.NewRequest(method, "http://unix/api/v1/agents/pi:"+spinoffParent+"/spinoffs", nil)
		r.Header.Set("X-Agent-Host-Identity", opaque("wid_", "github:42"))
		h.ServeHTTP(w, r)
		if method == "GET" {
			// A live row names its profile (from show) and the repository
			// the parent conversation does not run in.
			if w.Code != 200 || !strings.Contains(w.Body.String(), "Fixture child") || !strings.Contains(w.Body.String(), `"profile":"fixture-profile"`) || !strings.Contains(w.Body.String(), `"other_repository":"sibling"`) || strings.Contains(w.Body.String(), "ended_at") {
				t.Fatalf("%d %s", w.Code, w.Body.String())
			}
		} else if w.Code == 200 {
			t.Fatal("spinoff write accepted")
		}
	}
	selected := httptest.NewRecorder()
	h.ServeHTTP(selected, httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+spinoffParent+"/spinoffs?run="+spinoffFixtureID, nil))
	if selected.Code != 200 || !strings.Contains(selected.Body.String(), "Synthetic merge conflict") || !strings.Contains(selected.Body.String(), "/invented/worker-checkout") {
		t.Fatalf("native result fields lost: %d %s", selected.Code, selected.Body.String())
	}
	h = historyHandlerWithReader(cfg, func(*http.Request) bool { return false }, func(transport.Config) ([]nativeSession, error) {
		t.Fatal("read before peer authorization")
		return nil, nil
	})
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("GET", "/api/v1/agents/pi:"+spinoffParent+"/spinoffs", nil))
	if w.Code != 403 {
		t.Fatal(w.Code)
	}
}
func TestSpinoffOtherRepository(t *testing.T) {
	for _, c := range []struct{ src, cwd, want string }{
		{"/home/u/src/kasvimaa", "/home/u/src/kasvimaa", ""},
		{"/home/u/src/kasvimaa", "/home/u/src/kasvimaa/web", ""},
		{"/home/u/src/kirjasto", "/home/u/src/kasvimaa", "kirjasto"},
		{"/home/u/src/kasvimaa", "/home/u/src/kasvimaa-sibling", "kasvimaa"},
		{"/home/u/src/kasvimaa-sibling", "/home/u/src/kasvimaa", "kasvimaa-sibling"},
		{"/home/u/src/kirjasto", "", ""},
		{"", "/home/u/src/kasvimaa", ""},
	} {
		if got := otherRepository(c.src, c.cwd); got != c.want {
			t.Fatalf("otherRepository(%q, %q) = %q, want %q", c.src, c.cwd, got, c.want)
		}
	}
}
func TestSpinoffEndedRowFacts(t *testing.T) {
	cfg, n := spinoffFixture(t)
	parent := nativeSession{id: spinoffParent, cwd: "/invented/source", state: "readable"}
	creator := struct {
		Harness   string `json:"harness"`
		SessionID string `json:"session_id"`
	}{"pi", spinoffParent}
	run := nativeSpinoff{ID: spinoffFixtureID, Kind: "spinoff", Title: "Failed child", Status: "failed", SourceRepo: "/invented/source", Creator: &creator, Nodes: []spinoffNode{n}, CreatedAt: "2026-10-16T10:00:00Z", Harness: "claude"}
	b, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": []nativeSpinoff{run}}})
	run.Manifest.Selection.Profile = "tarkka"
	run.Manifest.UpdatedAt = "2026-10-16T10:42:00Z"
	bin := filepath.Join(cfg.Home, ".local", "bin", "taskfleet")
	if e := os.MkdirAll(filepath.Dir(bin), 0700); e != nil {
		t.Fatal(e)
	}
	t.Setenv("PATH", filepath.Dir(bin))
	h := historyHandlerWithReader(cfg, func(*http.Request) bool { return true }, func(transport.Config) ([]nativeSession, error) { return []nativeSession{parent}, nil })
	type inventory struct {
		Availability string           `json:"availability"`
		Runs         []map[string]any `json:"runs"`
		Discarded    []string         `json:"discarded_run_ids"`
	}
	readInventory := func(t *testing.T, detail nativeSpinoff, query string, list []byte) inventory {
		t.Helper()
		d, _ := json.Marshal(map[string]any{"schema_version": 1, "data": detail})
		script := "#!/bin/sh\ncase \"$1\" in version) printf '%s' '{\"schema_version\":1,\"data\":{\"version\":\"0.15.0\"}}';; *) if [ \"$2\" = show ]; then printf '%s' '" + string(d) + "'; else printf '%s' '" + string(list) + "'; fi;; esac\n"
		if e := os.WriteFile(bin, []byte(script), 0700); e != nil {
			t.Fatal(e)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+spinoffParent+"/spinoffs"+query, nil))
		var got inventory
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &got) != nil {
			t.Fatalf("%d %s", w.Code, w.Body.String())
		}
		return got
	}
	read := func(t *testing.T, detail nativeSpinoff, query string) []map[string]any {
		t.Helper()
		got := readInventory(t, detail, query, b)
		if got.Availability != "available" || len(got.Discarded) != 0 {
			t.Fatalf("unexpected inventory: %+v", got)
		}
		return got.Runs
	}
	branch := "wt/fixture-child"
	kept := run
	kept.Preserved = []spinoffPreserved{{Branch: &branch, BranchPresent: true}}
	rows := read(t, kept, "")
	if len(rows) != 1 {
		t.Fatalf("preserved run not listed: %v", rows)
	}
	r := rows[0]
	if r["state"] != "failed" || r["ended_at"] != "2026-10-16T10:42:00Z" || r["profile"] != "tarkka" || r["harness"] != "claude" || r["other_repository"] != nil || r["preserved"] != true || r["branch"] != branch {
		t.Fatalf("ended row facts: %v", r)
	}
	gone := run
	gone.Preserved = []spinoffPreserved{{Branch: &branch}}
	gone.WorktreePath = filepath.Join(cfg.Home, "src", "source__worktrees", "wt-child")
	for _, tc := range []struct {
		name string
		work []spinoffPreserved
		kept bool
	}{
		{"paths are not presence", gone.Preserved, false},
		{"empty observation", []spinoffPreserved{}, false},
		{"worktree on a later node", []spinoffPreserved{{}, {WorktreePresent: true, Worktree: &gone.WorktreePath}}, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			detail := gone
			detail.Preserved = tc.work
			for _, query := range []string{"", "?run=" + spinoffFixtureID} {
				rows := read(t, detail, query)
				if len(rows) != 1 || rows[0]["state"] != "failed" || rows[0]["preserved"] != tc.kept {
					t.Fatalf("failed row (%q): %v", query, rows)
				}
				if !tc.kept && (rows[0]["branch"] != "" || rows[0]["worktree"] != "") {
					t.Fatalf("handled row exposes gone work as recoverable: %v", rows)
				}
			}
		})
	}
	for _, status := range []string{"done", "cancelled"} {
		t.Run(status, func(t *testing.T) {
			ended := kept
			ended.Status = status
			partialList, _ := json.Marshal(map[string]any{"schema_version": 1, "warnings": []string{"transcript discovery incomplete"}, "data": map[string]any{"runs": []nativeSpinoff{ended}}})
			got := readInventory(t, ended, "", partialList)
			if got.Availability != "partial" || len(got.Discarded) != 0 || len(got.Runs) != 1 || got.Runs[0]["preserved"] != true {
				t.Fatalf("retained work during partial read: %+v", got)
			}
			ended.Preserved = []spinoffPreserved{}
			got = readInventory(t, ended, "", partialList)
			if got.Availability != "partial" || len(got.Runs) != 0 || len(got.Discarded) != 1 || got.Discarded[0] != ended.ID {
				t.Fatalf("verified absence during partial read: %+v", got)
			}
			for _, work := range [][]spinoffPreserved{nil, {{Verification: "unverifiable"}}} {
				ended.Preserved = work
				got = readInventory(t, ended, "", b)
				if got.Availability != "partial" || len(got.Discarded) != 0 {
					t.Fatalf("unverified absence must not signal removal: %+v", got)
				}
			}
		})
	}
	// An unrelated inventory warning must not keep an old actionable row
	// once the very same run shows landing and verified absence.
	unmerged := kept
	unmerged.Status = "done"
	partialList, _ := json.Marshal(map[string]any{"schema_version": 1, "warnings": []string{"transcript discovery incomplete"}, "data": map[string]any{"runs": []nativeSpinoff{unmerged}}})
	got := readInventory(t, unmerged, "", partialList)
	if got.Availability != "partial" || len(got.Discarded) != 0 || len(got.Runs) != 1 || got.Runs[0]["state"] != "unmerged" || got.Runs[0]["preserved"] != true {
		t.Fatalf("expected actionable unmerged row: %+v", got)
	}
	landed := gone
	landed.Status, landed.Landed = "done", true
	got = readInventory(t, landed, "", partialList)
	if got.Availability != "partial" || len(got.Runs) != 0 || len(got.Discarded) != 1 || got.Discarded[0] != unmerged.ID {
		t.Fatalf("expected positive cleanup evidence: %+v", got)
	}
	for _, work := range [][]spinoffPreserved{nil, {{Verification: "unverifiable"}}} {
		uncertain := landed
		uncertain.Preserved = work
		got := readInventory(t, uncertain, "", b)
		if got.Availability != "partial" || len(got.Discarded) != 0 {
			t.Fatalf("unverified cleanup must not signal removal: %+v", got)
		}
	}
	landedBranch := landed
	landedBranch.Preserved = kept.Preserved
	got = readInventory(t, landedBranch, "", partialList)
	if len(got.Discarded) != 0 || len(got.Runs) != 1 || got.Runs[0]["state"] != "merged" || got.Runs[0]["preserved"] != true {
		t.Fatalf("expected merged run with retained branch: %+v", got)
	}
	// A merged run whose worktree is still on disk stays for its cleanup; a
	// symlink in the worktree's place is not a worktree.
	if e := os.MkdirAll(filepath.Dir(gone.WorktreePath), 0700); e != nil {
		t.Fatal(e)
	}
	if e := os.Symlink(cfg.Home, gone.WorktreePath); e != nil {
		t.Fatal(e)
	}
	got = readInventory(t, landed, "", partialList)
	if len(got.Runs) != 0 || len(got.Discarded) != 1 || got.Discarded[0] != landed.ID {
		t.Fatalf("symlinked worktree counted: %+v", got)
	}
	if e := os.Remove(gone.WorktreePath); e != nil {
		t.Fatal(e)
	}
	if e := os.Mkdir(gone.WorktreePath, 0700); e != nil {
		t.Fatal(e)
	}
	rows = read(t, landed, "")
	if len(rows) != 1 || rows[0]["state"] != "merged" || rows[0]["preserved"] != true {
		t.Fatalf("merged run with its worktree left: %v", rows)
	}
}
func TestSpinoffListVerifiesAdjacentEndedRunsIndependently(t *testing.T) {
	cfg, _ := spinoffFixture(t)
	parent := nativeSession{id: spinoffParent, cwd: "/invented/source", state: "readable"}
	const otherID = "01m521vczarx5bkx086n64t1t3"
	recent := nativeSpinoff{ID: spinoffFixtureID, Kind: "spinoff", Status: "done", SourceRepo: parent.cwd, Nodes: []spinoffNode{}, CreatedAt: "2026-10-16T10:01:00Z"}
	if err := json.Unmarshal([]byte(`{"created_by_session":{"harness":"pi","session_id":"`+spinoffParent+`"}}`), &recent); err != nil {
		t.Fatal(err)
	}
	older := recent
	older.ID, older.Status, older.CreatedAt = otherID, "failed", "2026-10-16T10:00:00Z"
	list, err := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": []nativeSpinoff{older, recent}}})
	if err != nil {
		t.Fatal(err)
	}
	branch := "wt/retained"
	older.Preserved = []spinoffPreserved{{Branch: &branch, BranchPresent: true}}
	detail, err := json.Marshal(map[string]any{"schema_version": 1, "data": older})
	if err != nil {
		t.Fatal(err)
	}
	bin := filepath.Join(cfg.Home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	// The newest run cannot be verified. The older retained run must still
	// be named, not lost or paired with the newer run's unverified row.
	script := fmt.Sprintf("#!/bin/sh\ncase \"$1 $2\" in\nversion*) printf '%%s' '{\"schema_version\":1,\"data\":{\"version\":\"0.15.0\"}}';;\n'run list') printf '%%s' '%s';;\n'run show') [ \"$3\" = %s ] && printf '%%s' '%s';;\nesac\n", list, older.ID, detail)
	if err := os.WriteFile(bin, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	serveSpinoffs(w, httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+spinoffParent+"/spinoffs", nil), cfg, []nativeSession{parent})
	var got struct {
		Availability string       `json:"availability"`
		Runs         []spinoffRow `json:"runs"`
	}
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &got) != nil || got.Availability != "partial" || len(got.Runs) != 2 {
		t.Fatalf("expected partial reply with both observations, got %d %s", w.Code, w.Body)
	}
	if kept, unknown := got.Runs[0], got.Runs[1]; kept.ID != older.ID || !kept.Preserved || kept.Branch != branch || kept.State != "failed" || unknown.ID != recent.ID || unknown.Preserved || unknown.State != "unknown" {
		t.Fatalf("details crossed run boundaries: %s", w.Body)
	}
}

func TestSpinoffUnavailableTaskfleet(t *testing.T) {
	home := t.TempDir()
	binary := filepath.Join(home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(binary), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(binary, []byte("#!/bin/sh\nexit 127\n"), 0700); err != nil {
		t.Fatal(err)
	}
	var result any
	if taskfleetRead(context.Background(), home, []string{"run", "list", "--output", "json"}, &result) {
		t.Fatal("unavailable native reader appeared available")
	}
}
func TestSpinoffStateHonesty(t *testing.T) {
	for _, c := range []struct {
		r    nativeSpinoff
		want string
	}{{nativeSpinoff{Status: "running"}, "working"}, {nativeSpinoff{Status: "running", Lifecycle: "interactive", Attention: true}, "waiting_parent"}, {nativeSpinoff{Status: "failed", Landed: true}, "merged"}, {nativeSpinoff{Status: "failed"}, "failed"}, {nativeSpinoff{Status: "done"}, "unmerged"}, {nativeSpinoff{Status: "cancelled"}, "unmerged"}, {nativeSpinoff{Status: "running", Stalled: true}, "unknown"}, {nativeSpinoff{Status: "running", Attention: true}, "unknown"}} {
		if got := spinoffState(c.r); got != c.want {
			t.Fatalf("%+v -> %s", c.r, got)
		}
	}
}

// A worker that asked its parent (taskfleet node ask) waits for the
// conversation's agent, never at its own prompt for the browser's person.
// An expired or ended ask is nobody's to answer.
func TestSpinoffAskingParentWaitsForParent(t *testing.T) {
	run := func(raw string) nativeSpinoff {
		var r nativeSpinoff
		if err := json.Unmarshal([]byte(raw), &r); err != nil {
			t.Fatal(err)
		}
		return r
	}
	open := run(`{"status":"running","open_ask":{"state":"open","question":"Drop the v1 API?"}}`)
	escalated := run(`{"status":"running","open_ask":{"state":"escalated","question":"q"}}`)
	for _, r := range []nativeSpinoff{open, escalated} {
		if state, awaiting := liveWorkerState(nil, os.Getuid(), r, time.Now()); state != "waiting_parent" || awaiting {
			t.Fatalf("%s ask -> state=%s awaiting_input=%v", r.OpenAsk.State, state, awaiting)
		}
	}
	for _, raw := range []string{
		`{"status":"running","open_ask":{"state":"expired","question":"q"}}`,
		`{"status":"done","open_ask":{"state":"open","question":"q"}}`,
	} {
		r := run(raw)
		if state := spinoffState(r); state == "waiting_parent" {
			t.Fatalf("%s -> %s", raw, state)
		}
	}
	// A dead supervisor's question is no longer waited on by anyone.
	if got := spinoffState(run(`{"status":"running","supervisor":{"state":"dead"},"open_ask":{"state":"open","question":"q"}}`)); got != "unknown" {
		t.Fatalf("dead supervisor -> %s", got)
	}
	// The conversation's work goes on while its agent owes the answer.
	parent := nativeSession{id: spinoffParent}
	open.ID, open.Kind, open.SourceRepo = spinoffFixtureID, "spinoff", "/repo"
	open.Creator = &struct {
		Harness   string `json:"harness"`
		SessionID string `json:"session_id"`
	}{"pi", parent.id}
	if !belongsSpinoff(open, parent) {
		t.Fatal("fixture run does not belong to its parent")
	}
	if working, idle := workingSpinoffs(nil, os.Getuid(), []nativeSpinoff{open}, time.Now()); working != 1 || idle != 0 {
		t.Fatalf("asking worker counted working=%d idle=%d", working, idle)
	}
}

func TestOpenAskRowOnlyForLiveEscalatedAsk(t *testing.T) {
	base := `{"status":"running","created_by_session":{"harness":"pi","session_id":"` + spinoffParent + `"},"open_ask":{"ask_id":7,"state":"escalated","question":"Can we drop the v1 API?","options":["keep","drop"],"default":"keep","expires_at":"2026-12-28T12:00:00Z"}}`
	run := func(raw string) nativeSpinoff {
		var r nativeSpinoff
		if err := json.Unmarshal([]byte(raw), &r); err != nil {
			t.Fatal(err)
		}
		return r
	}
	got := openAskRow(run(base), "waiting_parent")
	if got == nil || got.AskID != 7 || got.Question != "Can we drop the v1 API?" || got.Default != "keep" || got.ExpiresAt != "2026-12-28T12:00:00Z" || len(got.Options) != 2 {
		t.Fatalf("live escalated ask: %+v", got)
	}
	for _, tc := range []struct{ name, raw, state string }{
		{"not waiting", base, "working"},
		{"answered without an ask", `{"status":"running"}`, "waiting_parent"},
		{"not yet escalated", strings.Replace(base, `"escalated"`, `"open"`, 1), "waiting_parent"},
		{"expired", strings.Replace(base, `"escalated"`, `"expired"`, 1), "waiting_parent"},
		{"missing ask id", strings.Replace(base, `"ask_id":7,`, "", 1), "waiting_parent"},
		{"missing deadline", strings.Replace(base, `,"expires_at":"2026-12-28T12:00:00Z"`, "", 1), "waiting_parent"},
		{"bad deadline", strings.Replace(base, `2026-12-28T12:00:00Z`, `later`, 1), "waiting_parent"},
		{"too many options", strings.Replace(base, `"options":["keep","drop"]`, `"options":["a","b","c","d","e","f","g","h","i","j","k","l","m","n","o","p","q"]`, 1), "waiting_parent"},
		{"blank option", strings.Replace(base, `"drop"`, `" "`, 1), "waiting_parent"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got := openAskRow(run(tc.raw), tc.state); got != nil {
				t.Fatalf("unexpected ask: %+v", got)
			}
		})
	}
}

func TestSpinoffsProjectEscalatedAskAdditively(t *testing.T) {
	cfg, _ := spinoffFixture(t)
	parent := nativeSession{id: spinoffParent, cwd: "/invented/source", state: "readable"}
	run := nativeSpinoff{ID: spinoffFixtureID, Kind: "spinoff", Title: "Decision", Status: "running", SourceRepo: "/invented/source", CreatedAt: "2026-10-16T10:00:00Z"}
	if err := json.Unmarshal([]byte(`{"status":"running","created_by_session":{"harness":"pi","session_id":"`+spinoffParent+`"},"open_ask":{"ask_id":7,"state":"escalated","question":"Can we drop the v1 API?","options":["keep","drop"],"default":"keep","expires_at":"2026-12-28T12:00:00Z"}}`), &run); err != nil {
		t.Fatal(err)
	}
	list, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": []nativeSpinoff{run}}})
	detail, _ := json.Marshal(map[string]any{"schema_version": 1, "data": run})
	bin := filepath.Join(cfg.Home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	script := fmt.Sprintf("#!/bin/sh\ncase \"$1 $2\" in\nversion*) printf '%%s' '{\"schema_version\":1,\"data\":{\"version\":\"0.15.0\"}}';;\n'run list') printf '%%s' '%s';;\n'run show') printf '%%s' '%s';;\n*) exit 1;;\nesac\n", list, detail)
	if err := os.WriteFile(bin, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name   string
		header bool
		want   bool
	}{{"opted in", true, true}, {"older page", false, false}} {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+spinoffParent+"/spinoffs", nil)
			if tc.header {
				req.Header.Set(wireAdditionsHeader, "1")
			}
			w := httptest.NewRecorder()
			serveSpinoffs(w, req, cfg, []nativeSession{parent})
			body := w.Body.String()
			if w.Code != 200 || strings.Contains(body, `"open_ask":[`) {
				t.Fatalf("%d %s", w.Code, body)
			}
			has := strings.Contains(body, `"open_ask":{`)
			if has != tc.want || tc.want && (!strings.Contains(body, `"ask_id":7`) || !strings.Contains(body, `"question":"Can we drop the v1 API?"`) || !strings.Contains(body, `"default":"keep"`) || !strings.Contains(body, `"expires_at":"2026-12-28T12:00:00Z"`)) {
				t.Fatalf("open_ask present=%v: %s", has, body)
			}
		})
	}
}

func TestTaskfleetReplyTargetReadsLiveEscalatedAsk(t *testing.T) {
	cfg, _ := spinoffFixture(t)
	creator := `{"harness":"pi","session_id":"` + spinoffParent + `"}`
	run := func(state string, askID int) string {
		return fmt.Sprintf(`{"schema_version":1,"data":{"run_id":"%s","kind":"spinoff","source_repo":"/invented/source","created_by_session":%s,"title":"Decision","status":"running","open_ask":{"ask_id":%d,"state":"%s","question":"Can we drop the v1 API?","options":["keep","drop"],"default":"keep","expires_at":"2026-12-28T12:00:00Z"}}}`, spinoffFixtureID, creator, askID, state)
	}
	bin := filepath.Join(cfg.Home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	c := &ConversationController{home: cfg.Home, cfg: cfg}
	for _, tc := range []struct {
		name string
		body string
		key  string
		want string
	}{
		{"escalated", run("escalated", 7), taskfleetReplyKey(spinoffFixtureID, 7), "Can we drop the v1 API?"},
		{"not escalated", run("open", 7), taskfleetReplyKey(spinoffFixtureID, 7), ""},
		{"expired", run("expired", 7), taskfleetReplyKey(spinoffFixtureID, 7), ""},
		{"another ask", run("escalated", 8), taskfleetReplyKey(spinoffFixtureID, 7), ""},
		{"malformed key", run("escalated", 7), "tf_" + spinoffFixtureID + "_07", ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			script := "#!/bin/sh\nif [ \"$1 $2\" = \"run show\" ]; then printf '%s' '" + tc.body + "'; exit 0; fi\nexit 1\n"
			if err := os.WriteFile(bin, []byte(script), 0700); err != nil {
				t.Fatal(err)
			}
			excerpt, ok, source := c.replyTarget(spinoffParent, tc.key, "")
			if (tc.want == "" && ok) || (tc.want != "" && (!ok || excerpt != tc.want)) || source != "" {
				t.Fatalf("replyTarget(%q) = %q, %v, %q", tc.key, excerpt, ok, source)
			}
		})
	}
	if runID, askID, ok := parseTaskfleetReplyKey(taskfleetReplyKey(spinoffFixtureID, 7)); !ok || runID != spinoffFixtureID || askID != 7 {
		t.Fatalf("parse key: %q %d %v", runID, askID, ok)
	}
}

func TestSpinoffArchivePreferredAndLiveFallback(t *testing.T) {
	cfg, n := spinoffFixture(t)
	archive := filepath.Join("runs", spinoffFixtureID, *n.Original.Path)
	writeSpinoffFile(t, cfg, archive, n.SessionID, n.OriginalCwd)
	writeSpinoffFile(t, cfg, *n.Live.Path, spinoffParent, n.Worktree) // stale/wrong worker must not be substituted
	if got := readSpinoffTranscript(cfg, spinoffFixtureID, "", n); got.Availability != "available" {
		t.Fatal(got)
	}
	_ = os.Remove(filepath.Join(cfg.Home, ".taskfleet", archive))
	if got := readSpinoffTranscript(cfg, spinoffFixtureID, "", n); got.Availability != "unavailable" {
		t.Fatal("wrong live worker accepted", got)
	}
	writeSpinoffFile(t, cfg, *n.Live.Path, n.SessionID, n.Worktree)
	if got := readSpinoffTranscript(cfg, spinoffFixtureID, "", n); got.Availability != "available" {
		t.Fatal("valid live fallback refused", got)
	}
}

func TestSpinoffIsolatedFiveTranscriptAnchors(t *testing.T) {
	cfg, n := spinoffFixture(t)
	runRoot := "formats/5/records/" + spinoffFixtureID
	archive := filepath.Join(runRoot, *n.Original.Path)
	writeSpinoffFile(t, cfg, archive, n.SessionID, n.OriginalCwd)
	writeSpinoffFile(t, cfg, filepath.Join("runs", spinoffFixtureID, *n.Original.Path), n.SessionID, n.OriginalCwd)
	if got := readSpinoffTranscript(cfg, spinoffFixtureID, runRoot, n); got.Availability != "available" {
		t.Fatalf("archive under exact run root: %+v", got)
	}
	if err := os.Remove(filepath.Join(cfg.Home, ".taskfleet", archive)); err != nil {
		t.Fatal(err)
	}
	if got := readSpinoffTranscript(cfg, spinoffFixtureID, runRoot, n); got.Availability != "unavailable" {
		t.Fatalf("selected another store after archive disappeared: %+v", got)
	}
	n.Live.Path = strptr("formats/5/.stage/pi-sessions/" + spinoffFixtureID + "/worker.jsonl")
	writeSpinoffFile(t, cfg, *n.Live.Path, n.SessionID, n.Worktree)
	if got := readSpinoffTranscript(cfg, spinoffFixtureID, runRoot, n); got.Availability != "available" {
		t.Fatalf("logical-home-relative live locator: %+v", got)
	}
	for _, wrongRoot := range []string{"formats/4/records/" + spinoffFixtureID, "formats/5/records/another-run"} {
		if got := readSpinoffTranscript(cfg, spinoffFixtureID, wrongRoot, n); got.Availability != "unavailable" {
			t.Fatalf("accepted mismatched run root: %+v", got)
		}
	}
}

func TestSpinoffCreatorHintDoesNotBreakUppercaseNativeID(t *testing.T) {
	for _, id := range []string{"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA", "------------------------------------"} {
		t.Run(id, func(t *testing.T) {
			home := t.TempDir()
			script := filepath.Join(home, "pi")
			_ = os.WriteFile(script, []byte("#!/bin/sh\ncat >/dev/null\n"), 0700)
			lock, e := os.CreateTemp(home, "owner")
			if e != nil {
				t.Fatal(e)
			}
			defer lock.Close()
			owner := &piOwnership{file: lock, id: id}
			p, e := launchPiRPCWithOwnership(script, home, home, "", []string{"PATH=/usr/bin:/bin"}, owner)
			if e != nil {
				t.Fatal(e)
			}
			defer p.close()
			found := false
			for _, v := range p.cmd.Env {
				if strings.HasPrefix(v, "TASKFLEET_CREATOR_SESSION=") {
					found = true
					if v != "TASKFLEET_CREATOR_SESSION=pi:"+id {
						t.Fatal(v)
					}
				}
			}
			if found != (id == "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa") {
				t.Fatalf("exported invalid creator: %v", found)
			}
		})
	}
}

func TestSpinoffWorktreeContainersAreNotOrdinaryWorkspaces(t *testing.T) {
	home := t.TempDir()
	entries := []Workspace{{Name: "source", Kind: "git_main_worktree", Metadata: "absent"}, {Name: "source__worktrees", Kind: "directory", Metadata: "absent"}, {Name: "personal__worktrees", Kind: "directory", Metadata: "absent"}, {Name: "annotated", Kind: "directory", Metadata: "valid"}, {Name: "direct-worker", Kind: "git_linked_worktree", Metadata: "absent"}}
	run := nativeSpinoff{ID: spinoffFixtureID, Kind: "spinoff", SourceRepo: filepath.Join(home, "src", "source"), Nodes: []spinoffNode{{Worktree: filepath.Join(home, "src", "source__worktrees", "wt-worker")}, {Worktree: filepath.Join(home, "src", "source", "nested-worker")}, {Worktree: filepath.Join(home, "src", "annotated", "worker")}, {Worktree: filepath.Join(home, "src", "direct-worker")}}}
	got := filterTaskfleetWorkspaces(home, entries, []nativeSpinoff{run})
	names := []string{}
	for _, e := range got {
		names = append(names, e.Name)
	}
	if strings.Join(names, ",") != "source,personal__worktrees,annotated" {
		t.Fatal(names)
	}
}

// The sidebar's working mark follows the parent's own working runs, not its
// wait process. A sibling checkout counts, but another session's run, a
// settled or stalled run and a caller-owned run do not.
func TestWorkingSpinoffsCountsOnlyTheParentsWorkingRuns(t *testing.T) {
	creator := func(id string) *struct {
		Harness   string `json:"harness"`
		SessionID string `json:"session_id"`
	} {
		return &struct {
			Harness   string `json:"harness"`
			SessionID string `json:"session_id"`
		}{"pi", id}
	}
	parent := nativeSession{id: spinoffParent, cwd: "/home/fixture/src/source"}
	run := func(edit func(*nativeSpinoff)) nativeSpinoff {
		r := nativeSpinoff{ID: spinoffFixtureID, Kind: "spinoff", Status: "running", SourceRepo: parent.cwd, Creator: creator(spinoffParent)}
		edit(&r)
		return r
	}
	runs := []nativeSpinoff{
		run(func(*nativeSpinoff) {}),
		run(func(r *nativeSpinoff) { r.Status = "pending"; r.SourceRepo = parent.cwd + "/web" }),
		run(func(r *nativeSpinoff) { r.SourceRepo = parent.cwd + "-sibling" }),
		run(func(r *nativeSpinoff) { r.Creator = creator("11111111-1111-4111-8111-111111111111") }),
		run(func(r *nativeSpinoff) { r.Status = "done" }),
		run(func(r *nativeSpinoff) { r.Stalled = true }),
		run(func(r *nativeSpinoff) { r.AgentOwner = "caller" }),
	}
	if got, _ := workingSpinoffs(nil, 0, groupAdoptableRuns(runs)[parent.id], time.Now()); got != 3 {
		t.Fatalf("working spinoffs = %d, want 3", got)
	}
	if got, _ := workingSpinoffs(nil, 0, nil, time.Now()); got != 0 {
		t.Fatalf("no runs = %d", got)
	}
}

// Release pilot.12 on the test host: the conductor created an interactive Claude run in another
// repository (~/Sources, outside ~/src). Taskfleet 0.17.1 read its live
// supervisor as dead. The run still belongs to the conversation, also when a
// restarted daemon holds no wait for it, and reads as unknown, not settled.
func TestCrossRepositoryRunWithDoubtedSupervisorStaysTheConversations(t *testing.T) {
	native := `{"run_id":"01m5w60pxynq08hyrxde3s1dyn","kind":"spinoff","lifecycle":"interactive","status":"pending",
	"title":"release pilot.12","created_at":"2026-10-26T13:22:23.301499092Z","source_repo":"/home/fixture/Sources/infra",
	"source_branch":"main","worktree_path":"/home/fixture/Sources/infra__worktrees/wt-release","harness":"claude",
	"node_transcripts":[{"node_id":"n-0001","harness":"claude","attempt":null,"session_id":null,"original_cwd":null,
	"worktree_path":"/home/fixture/Sources/infra__worktrees/wt-release","support":"unsupported",
	"live":{"anchor":"state-root","path":null,"availability":"unsupported"},"original":{"anchor":"run-root","path":null,"availability":"unsupported"}}],
	"created_by_run_id":null,"created_by_session":{"harness":"pi","session_id":"` + spinoffParent + `"},
	"supervisor":{"pid":1643413,"state":"dead","alive":false},"stalled":false,"attention_required":false}`
	var r nativeSpinoff
	if err := json.Unmarshal([]byte(native), &r); err != nil {
		t.Fatal(err)
	}
	parent := nativeSession{id: spinoffParent, cwd: "/home/fixture/src/open-habitat", state: "readable"}
	if !belongsSpinoff(r, parent) {
		t.Fatal("cross-repository run not attributed to its creator conversation")
	}
	if got := spinoffState(r); got != "unknown" {
		t.Fatalf("state = %s, want unknown", got)
	}
	r.Supervisor.State = "alive"
	if got, _ := workingSpinoffs(nil, 0, groupAdoptableRuns([]nativeSpinoff{r})[parent.id], time.Now()); got != 1 {
		t.Fatalf("working = %d, want 1", got)
	}
}

// A conversation's helper read asks Taskfleet for that conversation's runs
// only. The whole-home inventory grows with every run the account ever
// started; here it is unreadable, as an inventory past taskfleetRead's bound
// is, and must not decide anything about a conversation without runs.
func TestListParentRunsScopesToTheConversation(t *testing.T) {
	home := t.TempDir()
	binary := filepath.Join(home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(binary), 0700); err != nil {
		t.Fatal(err)
	}
	const taken = "01m521vczarx5bkx086n64t1t3"
	const gone = "01m521vczarx5bkx086n64t1t4"
	const broken = "01m521vczarx5bkx086n64t1t5"
	other := "11111111-1111-4111-8111-111111111111"
	created := `{"run_id":"` + spinoffFixtureID + `","kind":"spinoff","status":"running","source_repo":"/invented/repo","created_by_session":{"harness":"pi","session_id":"` + spinoffParent + `"},"node_transcripts":[]}`
	takenRun := `{"run_id":"` + taken + `","kind":"spinoff","status":"running","source_repo":"/invented/repo","created_by_session":{"harness":"pi","session_id":"` + other + `"},"node_transcripts":[]}`
	script := `#!/bin/sh
case "$1 $2 $3 $4" in
 "run list --creator-session pi:` + spinoffParent + `") printf '%s' '{"schema_version":1,"warnings":[],"data":{"runs":[` + created + `]}}' ;;
 "run list --creator-session "*) printf '%s' '{"schema_version":1,"warnings":[],"data":{"runs":[]}}' ;;
 "run show ` + taken + ` "*) printf '%s' '{"schema_version":1,"data":` + takenRun + `}' ;;
 "run show ` + gone + ` "*) printf '%s' '{"schema_version":1,"error":{"code":"run_not_found"}}'; exit 1 ;;
 *) exit 1 ;;
esac
`
	if err := os.WriteFile(binary, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	at := time.Now().UTC().Format(time.RFC3339Nano)
	writeOwners := func(runs map[string]runOwnerRecord) {
		t.Helper()
		dir := filepath.Join(home, ".config", "open-habitat")
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
		b, _ := json.Marshal(runOwners{SchemaVersion: 1, Runs: runs})
		if err := os.WriteFile(filepath.Join(dir, runOwnersFile), b, 0600); err != nil {
			t.Fatal(err)
		}
	}
	ctx := context.Background()

	runs, warnings, missed, ok := listParentRuns(ctx, home, nativeSession{id: "33333333-3333-4333-8333-333333333333"})
	if !ok || warnings || missed || len(runs) != 0 {
		t.Fatalf("a conversation without runs read %v (warnings %v, missed %v, ok %v)", runs, warnings, missed, ok)
	}

	// The parent's own run, one taken over from another conversation, and a
	// taken-over run Taskfleet no longer has; the created run was taken away.
	writeOwners(map[string]runOwnerRecord{
		taken: {Conversation: "pi:" + spinoffParent, At: at},
		gone:  {Conversation: "pi:" + spinoffParent, At: at},
	})
	runs, warnings, missed, ok = listParentRuns(ctx, home, nativeSession{id: spinoffParent})
	if !ok || warnings || missed || len(runs) != 2 {
		t.Fatalf("parent runs %v (warnings %v, missed %v, ok %v)", runs, warnings, missed, ok)
	}
	for _, r := range runs {
		if !belongsSpinoff(r, nativeSession{id: spinoffParent}) {
			t.Fatalf("run %s not attributed to its parent", r.ID)
		}
	}
	if runs, _, _, _ := listParentRuns(ctx, home, nativeSession{id: other}); len(runs) != 0 {
		t.Fatalf("another conversation read the parent's runs: %v", runs)
	}

	// A taken-over run that cannot be read may be one of the parent's.
	writeOwners(map[string]runOwnerRecord{broken: {Conversation: "pi:" + spinoffParent, At: at}})
	if _, _, missed, ok := listParentRuns(ctx, home, nativeSession{id: spinoffParent}); !ok || !missed {
		t.Fatalf("unreadable taken-over run was not reported missed (ok %v)", ok)
	}
}

// Taskfleet keeps every run it ever made, so `run list` grows with the
// account's history. An account with a few thousand ended runs must still
// read the whole-home list (the rail, wakes) and a conversation's live worker:
// an unreadable list hides it, and every live wait then reads as a run of
// unknown state. The fake answers every list read with the whole history.
func TestSpinoffsReadALongTaskfleetHistory(t *testing.T) {
	// Exercise the byte boundary, not the speed of the race-instrumented decoder.
	taskfleetListTimeout = 20 * time.Second
	t.Cleanup(func() { taskfleetListTimeout = 2 * time.Second })
	cfg, _ := spinoffFixture(t)
	parent := nativeSession{id: spinoffParent, cwd: "/invented/source", state: "readable"}
	run := func(id, session, status string) map[string]any {
		return map[string]any{"run_id": id, "kind": "spinoff", "title": "An ended worker of another conversation with an ordinary title", "status": status, "lifecycle": "autonomous", "source_repo": "/invented/source", "worktree_path": "/invented/source__worktrees/wt-" + id[16:] + "-an-ordinary-slug", "created_at": "2026-10-16T10:00:00Z", "created_by_session": map[string]string{"harness": "pi", "session_id": session}, "supervisor": map[string]any{"pid": nil, "state": "dead", "alive": false}, "node_transcripts": []any{map[string]any{"node_id": "n-0001", "harness": "pi", "session_id": spinoffSession, "support": "supported", "original": map[string]any{"anchor": "run-root", "path": "evidence/n-0001/pi-session.original.jsonl", "availability": "available"}, "live": map[string]any{"anchor": "state-root", "path": ".creating/pi-sessions/" + id + "/worker.jsonl", "availability": "missing"}}}}
	}
	runs := []any{}
	for i := range 7000 {
		runs = append(runs, run(fmt.Sprintf("01m521vczarx5bkx%010d", i), spinoffSession, "done"))
	}
	live := run(spinoffFixtureID, spinoffParent, "pending")
	live["created_at"] = "2026-12-01T10:00:00Z"
	live["supervisor"] = map[string]any{"pid": 1, "state": "alive", "alive": true}
	runs = append(runs, live)
	list, err := json.MarshalIndent(map[string]any{"schema_version": 1, "warnings": []string{}, "data": map[string]any{"runs": runs}}, "", "  ")
	if err != nil {
		t.Fatal(err)
	}
	if len(list) <= 2*taskfleetReadLimit {
		t.Fatalf("fixture is only %d bytes", len(list))
	}
	listFile := filepath.Join(cfg.Home, "list.json")
	if err := os.WriteFile(listFile, list, 0600); err != nil {
		t.Fatal(err)
	}
	bin := filepath.Join(cfg.Home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	script := "#!/bin/sh\ncase \"$1 $2\" in \"version --output\") printf '%s' '{\"schema_version\":1,\"data\":{\"version\":\"0.24.0\"}}';; \"run list\") exec cat '" + listFile + "';; *) exit 1;; esac\n"
	if err := os.WriteFile(bin, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	if listed, ok := listTaskfleetRuns(t.Context(), cfg.Home); !ok || len(listed) != len(runs) || listed[len(listed)-1].ID != spinoffFixtureID {
		t.Fatalf("list read failed: ok=%v runs=%d", ok, len(listed))
	}
	w := httptest.NewRecorder()
	serveSpinoffs(w, httptest.NewRequest("GET", "/api/v1/agents/pi:"+spinoffParent+"/spinoffs", nil), cfg, []nativeSession{parent})
	var reply struct {
		Availability string `json:"availability"`
		Runs         []struct {
			ID    string `json:"run_id"`
			State string `json:"state"`
		} `json:"runs"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil {
		t.Fatal(err, w.Body.String())
	}
	if reply.Availability != "available" || len(reply.Runs) != 1 || reply.Runs[0].ID != spinoffFixtureID || reply.Runs[0].State == "unknown" {
		t.Fatalf("live worker hidden by a long history: %s", w.Body.String())
	}
}

// The real released 0.36.0 run show adds context_size and leaves ancillary
// fields go; the daemon's existing reader must accept the unmodified reply.
func TestTaskfleet036RunShowRealReply(t *testing.T) {
	home := t.TempDir()
	bin := filepath.Join(home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	fixture, err := filepath.Abs("testdata/taskfleet-0.36.0-run-show.json")
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(bin, []byte("#!/bin/sh\nexec cat '"+fixture+"'\n"), 0700); err != nil {
		t.Fatal(err)
	}
	var reply struct {
		Schema int           `json:"schema_version"`
		Data   nativeSpinoff `json:"data"`
	}
	if !taskfleetRead(t.Context(), home, []string{"run", "show", "01manqf2b1h2an52g5p5fjsfrc", "--output", "json"}, &reply) ||
		reply.Schema != 1 || reply.Data.ID != "01manqf2b1h2an52g5p5fjsfrc" || reply.Data.Status != "pending" {
		t.Fatalf("real 0.36.0 reply rejected: %+v", reply)
	}
}

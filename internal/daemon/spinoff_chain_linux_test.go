//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestSpinoffStateHandedOverAndUnknown(t *testing.T) {
	handed := nativeSpinoff{Status: "handed-over"}
	if got := spinoffState(handed); got != "handed_over" {
		t.Fatalf("handed-over state = %q", got)
	}
	if got := spinoffState(nativeSpinoff{Status: "future-word"}); got != "unknown" {
		t.Fatalf("unknown status word = %q", got)
	}
}

func TestSpinoffChainsFollowLinksToTheActiveWorker(t *testing.T) {
	const a, b, c = "01m521vczarx5bkx086n64t1t2", "01m521vczarx5bkx086n64t1t3", "01m521vczarx5bkx086n64t1t4"
	runs := []nativeSpinoff{
		{ID: a, Status: "handed-over", SuccessorRunID: b, CreatedAt: "2026-12-25T01:00:00Z"},
		{ID: b, Status: "failed", PredecessorRunID: a, SuccessorRunID: c, CreatedAt: "2026-12-25T02:00:00Z"},
		{ID: c, Status: "running", PredecessorRunID: b, CreatedAt: "2026-12-25T03:00:00Z"},
		{ID: "01m521vczarx5bkx086n64t1t5", Status: "running", CreatedAt: "2026-12-25T00:30:00Z"},
	}
	chains := spinoffChains(runs)
	if len(chains) != 2 {
		t.Fatalf("chains = %d", len(chains))
	}
	var chain spinoffChain
	for _, candidate := range chains {
		if len(candidate.Members) == 3 {
			chain = candidate
		}
	}
	if got := []string{chain.Members[0].ID, chain.Members[1].ID, chain.Members[2].ID}; strings.Join(got, ",") != strings.Join([]string{a, b, c}, ",") {
		t.Fatalf("members = %v", got)
	}
	if chain.Active.ID != c {
		t.Fatalf("active = %s", chain.Active.ID)
	}
	if active, index, members := activeSpinoff(runs, runs[1]); active.ID != c || index != 3 || len(members) != 3 {
		t.Fatalf("middle active = %s #%d of %d", active.ID, index, len(members))
	}
}

func TestSpinoffChainsIgnoreARefusedContinuationAttempt(t *testing.T) {
	const p, refused, s = "01m521vczarx5bkx086n64t1t2", "01m521vczarx5bkx086n64t1t3", "01m521vczarx5bkx086n64t1t4"
	runs := []nativeSpinoff{
		{ID: p, Status: "handed-over", SuccessorRunID: s, CreatedAt: "2026-12-25T01:00:00Z"},
		{ID: refused, Status: "failed", PredecessorRunID: p, CreatedAt: "2026-12-25T02:00:00Z"},
		{ID: s, Status: "running", PredecessorRunID: p, CreatedAt: "2026-12-25T03:00:00Z"},
	}
	chains := spinoffChains(runs)
	if len(chains) != 2 {
		t.Fatalf("chains = %d", len(chains))
	}
	var confirmed, lone spinoffChain
	for _, chain := range chains {
		if len(chain.Members) == 2 {
			confirmed = chain
		} else if chain.Members[0].ID == refused {
			lone = chain
		}
	}
	if got := []string{confirmed.Members[0].ID, confirmed.Members[1].ID}; strings.Join(got, ",") != strings.Join([]string{p, s}, ",") || confirmed.Active.ID != s {
		t.Fatalf("confirmed chain = %+v", confirmed)
	}
	if lone.Active.ID != refused {
		t.Fatalf("refused attempt was not its own chain: %+v", lone)
	}
	// One-sided claims never join a chain.
	unconfirmed := nativeSpinoff{ID: "01m521vczarx5bkx086n64t1t5", Status: "running", PredecessorRunID: p, CreatedAt: "2026-12-25T04:00:00Z"}
	if chain, ok := spinoffChainFor([]nativeSpinoff{runs[0], runs[2], unconfirmed}, unconfirmed.ID); !ok || len(chain.Members) != 1 {
		t.Fatalf("unconfirmed predecessor claim joined a chain: %+v", chain)
	}
}

func TestWorkingSpinoffsCountsAChainOnceAndHandedOverAsWaiting(t *testing.T) {
	home := t.TempDir()
	file, err := os.Open(home)
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	const a, b, c = "01m521vczarx5bkx086n64t1t2", "01m521vczarx5bkx086n64t1t3", "01m521vczarx5bkx086n64t1t4"
	runs := []nativeSpinoff{
		{ID: a, Kind: "spinoff", Status: "handed-over", SuccessorRunID: b, SourceRepo: "/invented/repo", Creator: &struct {
			Harness   string `json:"harness"`
			SessionID string `json:"session_id"`
		}{"pi", spinoffParent}},
		{ID: b, Kind: "spinoff", Status: "running", PredecessorRunID: a, SourceRepo: "/invented/repo", Creator: &struct {
			Harness   string `json:"harness"`
			SessionID string `json:"session_id"`
		}{"pi", spinoffParent}},
	}
	if working, idle := workingSpinoffs(file, os.Getuid(), runs, time.Now()); working != 1 || idle != 0 {
		t.Fatalf("chain counts working=%d idle=%d", working, idle)
	}
	// A handed-over worker with no successor is waiting, and keeps the
	// conversation going.
	waiting := []nativeSpinoff{{ID: c, Kind: "spinoff", Status: "handed-over", SourceRepo: "/invented/repo", Creator: &struct {
		Harness   string `json:"harness"`
		SessionID string `json:"session_id"`
	}{"pi", spinoffParent}}}
	if working, idle := workingSpinoffs(file, os.Getuid(), waiting, time.Now()); working != 0 || idle != 1 {
		t.Fatalf("waiting handover working=%d idle=%d", working, idle)
	}
}

func TestWorkerFailedUnseenIgnoresACrashedMiddleWhenSuccessorWorks(t *testing.T) {
	home := t.TempDir()
	path := filepath.Join(home, "session.jsonl")
	body := []byte(`{"type":"session","version":3,"id":"22222222-2222-4222-8222-222222222222","cwd":"/invented/repo"}` + "\n" + `{"type":"message","id":"m1","parentId":null,"timestamp":"2026-12-25T00:00:00Z","message":{"role":"assistant","content":[{"type":"text","text":"old work"}]}}` + "\n")
	if err := os.WriteFile(path, body, 0600); err != nil {
		t.Fatal(err)
	}
	parent := nativeSession{id: spinoffParent, cwd: "/invented/repo", path: path, state: "readable"}
	dir := filepath.Join(home, ".taskfleet", "runs", "01m521vczarx5bkx086n64t1t2")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "manifest.json"), []byte(`{"status":"failed","updated_at":"2026-12-25T01:00:00Z"}`), 0600); err != nil {
		t.Fatal(err)
	}
	owned := []nativeSpinoff{
		{ID: "01m521vczarx5bkx086n64t1t2", Kind: "spinoff", Status: "failed", SourceRepo: "/invented/repo", SuccessorRunID: "01m521vczarx5bkx086n64t1t3", Manifest: struct {
			Selection struct {
				Profile string `json:"profile"`
			} `json:"selection"`
			UpdatedAt           string                   `json:"updated_at"`
			Model               string                   `json:"model"`
			NodeCount           int                      `json:"node_count"`
			ModelRefusal        *taskfleetModelRefusal   `json:"model_refusal"`
			ModelRefusalHistory []*taskfleetModelRefusal `json:"model_refusal_history"`
		}{UpdatedAt: "2026-12-25T01:00:00Z"}},
		{ID: "01m521vczarx5bkx086n64t1t3", Kind: "spinoff", Status: "running", SourceRepo: "/invented/repo", PredecessorRunID: "01m521vczarx5bkx086n64t1t2"},
	}
	if workerFailedUnseen(context.Background(), home, os.Getuid(), owned, parent) {
		t.Fatal("a crashed middle worker alarmed while its successor worked")
	}
}

func chainTaskfleetScript(t *testing.T, home string, listJSON string, shows map[string]string) string {
	t.Helper()
	bin := filepath.Join(home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	var b strings.Builder
	b.WriteString("#!/bin/sh\ncase \"$1 $2\" in\n")
	b.WriteString("\"version --output\") printf '%s' '{\"schema_version\":1,\"data\":{\"version\":\"0.30.0\"}}';;\n")
	b.WriteString("\"run list\") printf '%s' '" + strings.ReplaceAll(listJSON, "'", "'\\''") + "';;\n")
	b.WriteString("\"run show\") case \"$3\" in\n")
	for id, show := range shows {
		b.WriteString(id + ") printf '%s' '" + strings.ReplaceAll(show, "'", "'\\''") + "';;\n")
	}
	b.WriteString("*) exit 1;; esac;;\n*) exit 1;; esac\n")
	if err := os.WriteFile(bin, []byte(b.String()), 0700); err != nil {
		t.Fatal(err)
	}
	return bin
}

func TestSpinoffsAPIReturnsOneChainsWorkersAndHandoffMessages(t *testing.T) {
	home := t.TempDir()
	const a, b = "01m521vczarx5bkx086n64t1t2", "01m521vczarx5bkx086n64t1t3"
	creator := map[string]string{"harness": "pi", "session_id": spinoffParent}
	listRows := []map[string]any{
		{"run_id": a, "kind": "spinoff", "title": "Chain job", "status": "handed-over", "created_at": "2026-12-25T01:00:00Z", "source_repo": "/invented/repo", "source_branch": "main", "successor_run_id": b, "created_by_session": creator, "node_transcripts": []any{}},
		{"run_id": b, "kind": "spinoff", "title": "Chain job", "status": "running", "created_at": "2026-12-25T02:00:00Z", "source_repo": "/invented/repo", "source_branch": "main", "predecessor_run_id": a, "created_by_session": creator, "node_transcripts": []any{}},
	}
	list, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": listRows}})
	showA, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{
		"run_id": a, "kind": "spinoff", "title": "Chain job", "status": "handed-over", "created_at": "2026-12-25T01:00:00Z", "source_repo": "/invented/repo", "source_branch": "main", "successor_run_id": b, "created_by_session": creator,
		"landed": false, "landed_method": "git-verified", "report": map[string]any{"outcome": "handed-over", "summary": "half done", "handoff_message": "MESSAGE-FROM-ONE"},
		"preserved_work": []map[string]any{{"branch": "wt/one", "branch_present": true, "worktree_path": "/invented/one", "worktree_present": true, "verification": "verified"}},
		"manifest":       map[string]any{"updated_at": "2026-12-25T01:30:00Z", "selection": map[string]any{"profile": "one"}}, "node_transcripts": []any{},
	}})
	shows := map[string]string{a: string(showA)}
	chainTaskfleetScript(t, home, string(list), shows)
	t.Setenv("PATH", filepath.Dir(filepath.Join(home, ".local", "bin", "taskfleet")))

	cfg := transport.Config{Home: home, UID: os.Getuid(), Provider: "github", Subject: "42"}
	parent := nativeSession{id: spinoffParent, cwd: "/invented/repo", state: "readable"}
	w := httptest.NewRecorder()
	serveSpinoffs(w, wireAdditionsRequest(httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+spinoffParent+"/spinoffs", nil)), cfg, []nativeSession{parent})
	if w.Code != 200 {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	var reply struct {
		Availability string           `json:"availability"`
		Runs         []map[string]any `json:"runs"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil || reply.Availability != "available" || len(reply.Runs) != 2 {
		t.Fatalf("reply %+v %s", reply, w.Body.String())
	}
	byID := map[string]map[string]any{}
	for _, row := range reply.Runs {
		byID[row["run_id"].(string)] = row
	}
	if byID[a]["predecessor_run_id"] != nil || byID[a]["successor_run_id"] != b || byID[a]["handoff_message"] != "MESSAGE-FROM-ONE" || byID[a]["state"] != "handed_over" || byID[a]["status"] != "handed-over" || byID[a]["landed_method"] != "git-verified" {
		t.Fatalf("predecessor row %v", byID[a])
	}
	if byID[b]["predecessor_run_id"] != a || byID[b]["state"] != "working" {
		t.Fatalf("active row %v", byID[b])
	}
	// Selecting the earlier worker still includes the chain around it.
	w = httptest.NewRecorder()
	serveSpinoffs(w, wireAdditionsRequest(httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+spinoffParent+"/spinoffs?run="+a, nil)), cfg, []nativeSession{parent})
	if w.Code != 200 || !strings.Contains(w.Body.String(), b) || !strings.Contains(w.Body.String(), "MESSAGE-FROM-ONE") {
		t.Fatalf("selected chain: %d %s", w.Code, w.Body.String())
	}
}

func TestHandoffAndTakeoverCarryTheWholeChain(t *testing.T) {
	const a, b, c = "01m521vczarx5bkx086n64t1t2", "01m521vczarx5bkx086n64t1t3", "01m521vczarx5bkx086n64t1t4"
	creator := map[string]string{"harness": "pi", "session_id": spinoffParent}
	rows := []map[string]any{
		{"run_id": a, "kind": "spinoff", "title": "Chain job", "status": "handed-over", "created_at": "2026-12-25T01:00:00Z", "source_repo": "/invented/repo", "source_branch": "main", "successor_run_id": b, "created_by_session": creator, "node_transcripts": []any{}},
		{"run_id": b, "kind": "spinoff", "title": "Chain job", "status": "running", "created_at": "2026-12-25T02:00:00Z", "source_repo": "/invented/repo", "source_branch": "main", "predecessor_run_id": a, "created_by_session": creator, "node_transcripts": []any{}},
		{"run_id": c, "kind": "spinoff", "title": "Other job", "status": "running", "created_at": "2026-12-25T03:00:00Z", "source_repo": "/invented/repo", "source_branch": "main", "created_by_session": creator, "node_transcripts": []any{}},
	}
	list, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": rows}})
	home := t.TempDir()
	chainTaskfleetScript(t, home, string(list), nil)
	t.Setenv("PATH", filepath.Dir(filepath.Join(home, ".local", "bin", "taskfleet")))
	link := handoffLink{From: spinoffParent, To: "33333333-3333-4333-8333-333333333333"}
	cnt := &ConversationController{home: home}
	workers, code := cnt.handoffWorkers(context.Background(), link)
	if code != "" || len(workers) != 3 {
		t.Fatalf("handoff workers code=%q %+v", code, workers)
	}
	// The handoff opening names every worker of the chain (and the running
	// one), so the handed-over predecessor moves with its successor.
	ids := map[string]bool{}
	for _, worker := range workers {
		ids[worker.ID] = true
	}
	if !ids[a] || !ids[b] || !ids[c] {
		t.Fatalf("missing chain worker from handoff: %v", ids)
	}
	owners, changed, code := handoffRunOwners(home, link, workers)
	if code != "" || !changed || owners.Runs[a].Conversation != "pi:"+link.To || owners.Runs[b].Conversation != "pi:"+link.To {
		t.Fatalf("handoff owners code=%q changed=%v %+v", code, changed, owners.Runs)
	}
}

func TestRunTakeoverTakesTheChain(t *testing.T) {
	c, home := takeoverFixture(t)
	const a, b, cID = "01m521vczarx5bkx086n64t1t2", "01m521vczarx5bkx086n64t1t3", "01m521vczarx5bkx086n64t1t4"
	creator := map[string]string{"harness": "pi", "session_id": takeoverOld}
	run := func(id, title, status string, extra map[string]any) map[string]any {
		m := map[string]any{"run_id": id, "kind": "spinoff", "title": title, "status": status, "agent_owner": "taskfleet", "source_repo": filepath.Join(home, "src", "project"), "created_at": "2026-11-29T08:00:00Z", "created_by_session": creator, "node_transcripts": []any{}}
		for k, v := range extra {
			m[k] = v
		}
		return m
	}
	rows := []any{
		run(a, "Chain", "handed-over", map[string]any{"successor_run_id": b}),
		run(b, "Chain", "running", map[string]any{"predecessor_run_id": a}),
		run(cID, "Other", "running", nil),
	}
	list, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": rows}})
	bin := filepath.Join(home, ".local", "bin", "taskfleet")
	script := "#!/bin/sh\ncase \"$1 $2\" in \"version --output\") printf '%s' '{\"schema_version\":1,\"data\":{\"version\":\"0.30.0\"}}';; \"run list\") printf '%s' '" + string(list) + "';; *) exit 1;; esac\n"
	if err := os.WriteFile(bin, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	w := postRuns(c, turnTestID, sectionGeneration, `{"runs":["`+b+`"]}`)
	reply := decodeTakeover(t, w)
	if !reply.Applied || len(reply.Runs) != 2 {
		t.Fatalf("takeover reply %+v", reply)
	}
	for _, id := range []string{a, b} {
		if got := owner(t, c, home, id); got != turnTestID {
			t.Fatalf("chain member %s belongs to %q", id, got)
		}
	}
	if got := owner(t, c, home, cID); got != takeoverOld {
		t.Fatalf("unrelated run moved: %q", got)
	}
}

func TestWorkspaceOwnerTreatsChainMembersAsWaiting(t *testing.T) {
	const a, b = "01m521vczarx5bkx086n64t1t2", "01m521vczarx5bkx086n64t1t3"
	handed := nativeSpinoff{ID: a, Title: "Chain", Status: "handed-over", SuccessorRunID: b}
	successor := nativeSpinoff{ID: b, Title: "Chain", Status: "running", PredecessorRunID: a}
	if owner := runOwner(handed, nil, true, false); owner.Role != "worker" || owner.State != "waiting" {
		t.Fatalf("predecessor owner %+v", owner)
	}
	if owner := runOwner(successor, nil, false, false); owner.Role != "worker" || owner.State != "working" {
		t.Fatalf("active owner %+v", owner)
	}
	waiting := runOwner(handed, nil, false, false)
	if waiting.Role != "worker" || waiting.State != "waiting" {
		t.Fatalf("handed-over without successor owner %+v", waiting)
	}
	if owner := runOwner(handed, nil, true, true); owner.Role != "ended" || owner.State != "ended" {
		t.Fatalf("ended chain predecessor owner %+v", owner)
	}
}

func TestHostGuideNamesHandedOverWorkers(t *testing.T) {
	if !strings.Contains(hostContext, "open-habitat skill print workers") {
		t.Fatal("guide does not point to the workers companion")
	}
	workers, err := os.ReadFile(filepath.Join("..", "cli", "agent", "workers.md"))
	if err != nil {
		t.Fatal(err)
	}
	text := strings.Join(strings.Fields(string(workers)), " ")
	for _, want := range []string{"handed-over", "taskfleet run create --continue-from <run-id>", "Taskfleet's installed skills"} {
		if !strings.Contains(text, want) {
			t.Errorf("workers companion lacks handed-over guidance %q", want)
		}
	}
}

func TestRealTaskfleetChainRepliesDriveTheDaemon(t *testing.T) {
	fixtures := filepath.Join("testdata", "worker-chain")
	home := t.TempDir()
	dir := filepath.Join(home, ".fixtures")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"list.json", "show-1.json", "show-2.json", "show-3.json"} {
		b, err := os.ReadFile(filepath.Join(fixtures, name))
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, name), b, 0600); err != nil {
			t.Fatal(err)
		}
	}
	bin := filepath.Join(home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	script := `#!/bin/sh
case "$1 $2" in
"version --output") printf '%s' '{"schema_version":1,"data":{"version":"0.30.0"}}';;
"run list") cat "$HOME/.fixtures/list.json";;
"run show") case "$3" in
01k00000000000000000000101) cat "$HOME/.fixtures/show-1.json";;
01k00000000000000000000102) cat "$HOME/.fixtures/show-2.json";;
01k00000000000000000000103) cat "$HOME/.fixtures/show-3.json";;
*) exit 1;;
esac;;
*) exit 1;;
esac
`
	if err := os.WriteFile(bin, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", filepath.Dir(bin))
	cfg := transport.Config{Home: home, UID: os.Getuid(), Provider: "github", Subject: "42"}
	parent := nativeSession{id: spinoffParent, cwd: "/invented/repo", state: "readable"}
	w := httptest.NewRecorder()
	serveSpinoffs(w, wireAdditionsRequest(httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+spinoffParent+"/spinoffs", nil)), cfg, []nativeSession{parent})
	if w.Code != 200 {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	var reply struct {
		Availability string           `json:"availability"`
		Runs         []map[string]any `json:"runs"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil || reply.Availability != "available" || len(reply.Runs) != 3 {
		t.Fatalf("real replies: %+v %s", reply, w.Body.String())
	}
	byID := map[string]map[string]any{}
	for _, row := range reply.Runs {
		byID[row["run_id"].(string)] = row
	}
	const a, b, c = "01k00000000000000000000101", "01k00000000000000000000102", "01k00000000000000000000103"
	if byID[a]["state"] != "handed_over" || byID[a]["handoff_message"] != "Done: first half. Next: finish and test." || byID[a]["landed_method"] != "git-verified" || byID[a]["successor_run_id"] != b {
		t.Fatalf("real handed-over row: %v", byID[a])
	}
	if byID[b]["state"] != "failed" || byID[b]["predecessor_run_id"] != a || byID[b]["successor_run_id"] != c {
		t.Fatalf("real failed middle row: %v", byID[b])
	}
	if byID[c]["state"] != "working" || byID[c]["predecessor_run_id"] != b {
		t.Fatalf("real active row: %v", byID[c])
	}
	// The chain counts once and the failed middle raises no unseen failure.
	runs, ok := listTaskfleetRuns(context.Background(), home)
	if !ok {
		t.Fatal("real inventory unreadable")
	}
	file, err := os.Open(home)
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	if working, idle := workingSpinoffs(file, os.Getuid(), runs, time.Now()); working != 1 || idle != 0 {
		t.Fatalf("real chain counts working=%d idle=%d", working, idle)
	}
	if workerFailedUnseen(context.Background(), home, os.Getuid(), runs, parent) {
		t.Fatal("real failed middle alarmed while its successor worked")
	}
}

func TestWorktreeRunsShowsChainMembersWithoutAlarm(t *testing.T) {
	const a, b = "01m521vczarx5bkx086n64t1t2", "01m521vczarx5bkx086n64t1t3"
	home := t.TempDir()
	creator := map[string]string{"harness": "pi", "session_id": spinoffParent}
	rows := []map[string]any{
		{"run_id": a, "kind": "spinoff", "title": "Chain job", "status": "handed-over", "created_at": "2026-12-25T01:00:00Z", "source_repo": "/invented/repo", "successor_run_id": b, "worktree_path": "/invented/worktrees/old", "created_by_session": creator, "node_transcripts": []any{}},
		{"run_id": b, "kind": "spinoff", "title": "Chain job", "status": "running", "created_at": "2026-12-25T02:00:00Z", "source_repo": "/invented/repo", "predecessor_run_id": a, "worktree_path": "/invented/worktrees/new", "created_by_session": creator, "node_transcripts": []any{}},
	}
	list, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": rows}})
	chainTaskfleetScript(t, home, string(list), nil)
	t.Setenv("PATH", filepath.Dir(filepath.Join(home, ".local", "bin", "taskfleet")))
	obs := []worktreeObs{{path: "/invented/worktrees/old"}, {path: "/invented/worktrees/new"}}
	blockers, owners, ok := worktreeRuns(context.Background(), home, "/invented/repo", obs)
	if !ok || len(blockers) != 2 {
		t.Fatalf("worktreeRuns ok=%v blockers=%v", ok, blockers)
	}
	if owners[0] == nil || owners[0].State != "waiting" || owners[1] == nil || owners[1].State != "working" {
		t.Fatalf("chain worktree owners: old=%+v new=%+v", owners[0], owners[1])
	}
}

func TestWorktreeRunsFreesChainCopiesOnceTheActiveWorkerEnds(t *testing.T) {
	const a, b = "01m521vczarx5bkx086n64t1t2", "01m521vczarx5bkx086n64t1t3"
	home := t.TempDir()
	creator := map[string]string{"harness": "pi", "session_id": spinoffParent}
	rows := []map[string]any{
		{"run_id": a, "kind": "spinoff", "title": "Chain job", "status": "handed-over", "created_at": "2026-12-25T01:00:00Z", "source_repo": "/invented/repo", "successor_run_id": b, "worktree_path": "/invented/worktrees/old", "created_by_session": creator, "node_transcripts": []any{}},
		{"run_id": b, "kind": "spinoff", "title": "Chain job", "status": "done", "created_at": "2026-12-25T02:00:00Z", "source_repo": "/invented/repo", "predecessor_run_id": a, "worktree_path": "/invented/worktrees/new", "created_by_session": creator, "node_transcripts": []any{}},
	}
	list, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": rows}})
	chainTaskfleetScript(t, home, string(list), nil)
	t.Setenv("PATH", filepath.Dir(filepath.Join(home, ".local", "bin", "taskfleet")))
	obs := []worktreeObs{{path: "/invented/worktrees/old"}, {path: "/invented/worktrees/new"}}
	blockers, owners, ok := worktreeRuns(context.Background(), home, "/invented/repo", obs)
	if !ok || len(blockers) != 0 {
		t.Fatalf("worktreeRuns ok=%v blockers=%v", ok, blockers)
	}
	for i, owner := range owners {
		if owner == nil || owner.Role != "ended" || owner.State != "ended" {
			t.Fatalf("ended chain worktree %d owner: %+v", i, owner)
		}
	}
}

func TestProcessWaitDisplayReadsHandedOverAsWaiting(t *testing.T) {
	home := t.TempDir()
	show, err := os.ReadFile(filepath.Join("testdata", "worker-chain", "show-1.json"))
	if err != nil {
		t.Fatal(err)
	}
	bin := filepath.Join(home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	script := "#!/bin/sh\nprintf '%s' '" + strings.ReplaceAll(string(show), "'", "'\\''") + "'\n"
	if err := os.WriteFile(bin, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	const id = "01k00000000000000000000101"
	parent := nativeSession{id: spinoffParent}
	got, _, ok := showProcessSpinoff(context.Background(), bin, home, []string{"PATH=/usr/bin:/bin"}, id, parent)
	if !ok || got.State != "handed_over" || got.Status != "handed-over" || got.SuccessorRunID != "01k00000000000000000000102" {
		t.Fatalf("process wait display: ok=%v %+v", ok, got)
	}
}

func TestProcessWaitDisplayFollowsTheChainToTheActiveWorker(t *testing.T) {
	home := t.TempDir()
	const a = "01k00000000000000000000102"
	dir := filepath.Join(home, ".fixtures")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"show-2.json", "show-3.json"} {
		body, err := os.ReadFile(filepath.Join("testdata", "worker-chain", name))
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, name), body, 0600); err != nil {
			t.Fatal(err)
		}
	}
	bin := filepath.Join(home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	script := `#!/bin/sh
case "$3" in
01k00000000000000000000102) cat "$HOME/.fixtures/show-2.json";;
01k00000000000000000000103) cat "$HOME/.fixtures/show-3.json";;
*) exit 1;;
esac
`
	if err := os.WriteFile(bin, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	got, _, ok := showProcessSpinoff(context.Background(), bin, home, []string{"PATH=/usr/bin:/bin"}, a, nativeSession{id: spinoffParent})
	if !ok || got.RunID != a || got.Status != "failed" || got.State != "working" || got.SuccessorRunID != "" || got.PredecessorRunID != a {
		t.Fatalf("chain wait display: ok=%v %+v", ok, got)
	}
	if got.Title != "Fixture chain" {
		t.Fatalf("active worker not used: %+v", got)
	}
}

func TestSpinoffsAPIStopsChainExpansionAtRowLimit(t *testing.T) {
	home := t.TempDir()
	creator := map[string]string{"harness": "pi", "session_id": spinoffParent}
	pred := fmt.Sprintf("01m521vczarx5bkx086n64t%03d", 100)
	active := fmt.Sprintf("01m521vczarx5bkx086n64t%03d", 101)
	rows := []map[string]any{
		{"run_id": pred, "kind": "spinoff", "title": "Long chain", "status": "done", "created_at": "2026-12-25T00:00:00Z", "source_repo": "/invented/repo", "successor_run_id": active, "created_by_session": creator, "node_transcripts": []any{}},
		{"run_id": active, "kind": "spinoff", "title": "Long chain", "status": "running", "created_at": "2026-12-25T03:00:00Z", "source_repo": "/invented/repo", "predecessor_run_id": pred, "created_by_session": creator, "node_transcripts": []any{}},
	}
	for i := 0; i < 19; i++ {
		id := fmt.Sprintf("01m521vczarx5bkx086n64t%03d", 102+i)
		rows = append(rows, map[string]any{
			"run_id": id, "kind": "spinoff", "title": fmt.Sprintf("Other %d", i), "status": "running",
			"created_at": fmt.Sprintf("2026-12-25T02:%02d:00Z", i), "source_repo": "/invented/repo",
			"created_by_session": creator, "node_transcripts": []any{},
		})
	}
	list, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": rows}})
	show, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{
		"run_id": pred, "kind": "spinoff", "title": "Long chain", "status": "done", "landed": true,
		"created_at": "2026-12-25T00:00:00Z", "source_repo": "/invented/repo", "successor_run_id": active,
		"created_by_session": creator, "preserved_work": []any{}, "node_transcripts": []any{},
	}})
	chainTaskfleetScript(t, home, string(list), map[string]string{pred: string(show)})
	t.Setenv("PATH", filepath.Dir(filepath.Join(home, ".local", "bin", "taskfleet")))
	cfg := transport.Config{Home: home, UID: os.Getuid(), Provider: "github", Subject: "42"}
	parent := nativeSession{id: spinoffParent, cwd: "/invented/repo", state: "readable"}
	w := httptest.NewRecorder()
	serveSpinoffs(w, wireAdditionsRequest(httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+spinoffParent+"/spinoffs", nil)), cfg, []nativeSession{parent})
	if w.Code != 200 {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	var reply struct {
		Availability string           `json:"availability"`
		Runs         []map[string]any `json:"runs"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil || len(reply.Runs) != 20 || reply.Availability != "partial" {
		t.Fatalf("row-limited chain reply: %+v %s", reply, w.Body.String())
	}
	for _, row := range reply.Runs {
		if row["run_id"] == pred {
			t.Fatalf("chain completion exceeded the row limit: %v", row)
		}
	}
}

func TestSpinoffsAPIDoesNotExpandALongChain(t *testing.T) {
	home := t.TempDir()
	creator := map[string]string{"harness": "pi", "session_id": spinoffParent}
	ids := []string{
		fmt.Sprintf("01m521vczarx5bkx086n64t%03d", 200),
		fmt.Sprintf("01m521vczarx5bkx086n64t%03d", 201),
		fmt.Sprintf("01m521vczarx5bkx086n64t%03d", 202),
		fmt.Sprintf("01m521vczarx5bkx086n64t%03d", 203),
	}
	rows := []map[string]any{
		{"run_id": ids[0], "kind": "spinoff", "title": "Long chain", "status": "done", "created_at": "2026-12-25T00:00:00Z", "source_repo": "/invented/repo", "successor_run_id": ids[1], "created_by_session": creator, "node_transcripts": []any{}},
		{"run_id": ids[1], "kind": "spinoff", "title": "Long chain", "status": "running", "created_at": "2026-12-25T01:00:00Z", "source_repo": "/invented/repo", "predecessor_run_id": ids[0], "successor_run_id": ids[2], "created_by_session": creator, "node_transcripts": []any{}},
		{"run_id": ids[2], "kind": "spinoff", "title": "Long chain", "status": "running", "created_at": "2026-12-25T02:00:00Z", "source_repo": "/invented/repo", "predecessor_run_id": ids[1], "successor_run_id": ids[3], "created_by_session": creator, "node_transcripts": []any{}},
		{"run_id": ids[3], "kind": "spinoff", "title": "Long chain", "status": "running", "created_at": "2026-12-25T03:00:00Z", "source_repo": "/invented/repo", "predecessor_run_id": ids[2], "created_by_session": creator, "node_transcripts": []any{}},
	}
	list, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": rows}})
	show, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{
		"run_id": ids[0], "kind": "spinoff", "title": "Long chain", "status": "done", "landed": true,
		"created_at": "2026-12-25T00:00:00Z", "source_repo": "/invented/repo", "successor_run_id": ids[1],
		"created_by_session": creator, "preserved_work": []any{}, "node_transcripts": []any{},
	}})
	chainTaskfleetScript(t, home, string(list), map[string]string{ids[0]: string(show)})
	t.Setenv("PATH", filepath.Dir(filepath.Join(home, ".local", "bin", "taskfleet")))
	cfg := transport.Config{Home: home, UID: os.Getuid(), Provider: "github", Subject: "42"}
	parent := nativeSession{id: spinoffParent, cwd: "/invented/repo", state: "readable"}
	w := httptest.NewRecorder()
	serveSpinoffs(w, wireAdditionsRequest(httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+spinoffParent+"/spinoffs", nil)), cfg, []nativeSession{parent})
	if w.Code != 200 {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	var reply struct {
		Availability string           `json:"availability"`
		Runs         []map[string]any `json:"runs"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil || len(reply.Runs) != 3 || reply.Availability != "partial" {
		t.Fatalf("long chain reply: %+v %s", reply, w.Body.String())
	}
	for _, row := range reply.Runs {
		if row["run_id"] == ids[0] {
			t.Fatalf("long chain was expanded: %v", row)
		}
	}
}

func TestProcessWaitDisplayStopsAtLongChain(t *testing.T) {
	home := t.TempDir()
	dir := filepath.Join(home, ".fixtures")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	ids := []string{
		fmt.Sprintf("01m521vczarx5bkx086n64t%03d", 300),
		fmt.Sprintf("01m521vczarx5bkx086n64t%03d", 301),
		fmt.Sprintf("01m521vczarx5bkx086n64t%03d", 302),
		fmt.Sprintf("01m521vczarx5bkx086n64t%03d", 303),
	}
	titles := []string{"Run one", "Run two", "Run three", "Run four"}
	statuses := []string{"failed", "failed", "running", "done"}
	creator := map[string]string{"harness": "pi", "session_id": spinoffParent}
	for i, id := range ids {
		data := map[string]any{
			"run_id": id, "kind": "spinoff", "title": titles[i], "status": statuses[i],
			"created_at": fmt.Sprintf("2026-12-25T0%d:00:00Z", i+1), "source_repo": "/invented/repo",
			"created_by_session": creator, "node_transcripts": []any{},
		}
		if i > 0 {
			data["predecessor_run_id"] = ids[i-1]
		}
		if i+1 < len(ids) {
			data["successor_run_id"] = ids[i+1]
		}
		b, _ := json.Marshal(map[string]any{"schema_version": 1, "data": data})
		if err := os.WriteFile(filepath.Join(dir, id+".json"), b, 0600); err != nil {
			t.Fatal(err)
		}
	}
	bin := filepath.Join(home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	var script strings.Builder
	script.WriteString("#!/bin/sh\ncase \"$3\" in\n")
	for _, id := range ids {
		fmt.Fprintf(&script, "%s) cat \"$HOME/.fixtures/%s.json\";;\n", id, id)
	}
	script.WriteString("*) exit 1;;\nesac\n")
	if err := os.WriteFile(bin, []byte(script.String()), 0700); err != nil {
		t.Fatal(err)
	}
	got, _, ok := showProcessSpinoff(context.Background(), bin, home, []string{"PATH=/usr/bin:/bin"}, ids[0], nativeSession{id: spinoffParent})
	if !ok || got.RunID != ids[0] || got.Title != "Run three" || got.State != "working" {
		t.Fatalf("long chain stop: ok=%v %+v", ok, got)
	}
}

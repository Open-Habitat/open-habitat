//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

const (
	takeoverOld       = "22222222-2222-4222-8222-222222222222" // the conductor that created the runs
	takeoverOldGen    = "44444444-4444-4444-8444-444444444444"
	takeoverWorker    = "01m521vczarx5bkx086n64t1t2"
	takeoverSecond    = "01m53wnktnxb4w2xgdd79a66de"
	takeoverUnit      = "01m53wnktnxb4w2xgdd79a66df" // a fan-out unit: follows its driver
	takeoverCaller    = "01m53wnktnxb4w2xgdd79a66dg" // caller-owned
	takeoverUnknownID = "01m53wnktnxb4w2xgdd79a66dh"
)

// takeoverFixture is the section fixture (the new conversation turnTestID,
// launched by the daemon) with a synthetic Taskfleet whose runs the old
// conversation created, and the old conversation still live too.
func takeoverFixture(t *testing.T) (*ConversationController, string) {
	t.Helper()
	c, _, home := sectionFixture(t, true)
	c.sessions[takeoverOld] = &conversation{id: takeoverOld, workspace: "ws_example123", rpc: &piRPC{processGeneration: takeoverOldGen, exited: make(chan struct{})}}
	creator := map[string]string{"harness": "pi", "session_id": takeoverOld}
	run := func(id, title string) map[string]any {
		return map[string]any{"run_id": id, "kind": "spinoff", "title": title, "status": "running", "agent_owner": "taskfleet", "source_repo": filepath.Join(home, "src", "project"), "created_at": "2026-11-29T08:00:00Z", "created_by_session": creator, "node_transcripts": []any{}}
	}
	unit := run(takeoverUnit, "Unit")
	unit["created_by_run_id"] = takeoverSecond
	caller := run(takeoverCaller, "Caller")
	caller["agent_owner"] = "caller"
	list, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": []any{run(takeoverWorker, "Worker"), run(takeoverSecond, "Second"), unit, caller}}})
	bin := filepath.Join(home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	script := "#!/bin/sh\ncase \"$1 $2\" in \"version --output\") printf '%s' '{\"schema_version\":1,\"data\":{\"version\":\"0.15.0\"}}';; \"run list\") printf '%s' '" + string(list) + "';; *) exit 1;; esac\n"
	if err := os.WriteFile(bin, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	return c, home
}

func TestRunTakeoverCannotRefillRetiringHandoffSource(t *testing.T) {
	c, home := takeoverFixture(t)
	source := c.sessions[turnTestID]
	link := handoffLink{From: turnTestID, To: takeoverOld, Key: sectionGeneration}
	q := agentConversationQuery{id: "pi:" + source.id, workspace: source.workspace, current: true, generation: sectionGeneration}
	ids := []string{takeoverWorker}
	source.handoff = &handoffAttempt{starting: true}
	if _, status, code := c.takeOverRuns(t.Context(), q, ids, false); status != 409 || code != "handoff_in_progress" {
		t.Fatalf("takeover while the source retires: %d %q", status, code)
	}
	state, err := loadVisibility(home)
	if err != nil || putHandoffField(state, source.id, "archived_at", json.RawMessage(`"2026-01-01T12:00:00Z"`)) != nil || saveVisibility(home, state) != nil {
		t.Fatalf("save archive: %v", err)
	}
	source.handoff = nil // after handoffFinished, but before the idle Pi stops
	if _, status, code := c.takeOverRuns(t.Context(), q, ids, false); status != 409 || code != "conversation_archived" {
		t.Fatalf("takeover into archived source: %d %q", status, code)
	}
	if workers, code := c.handoffWorkers(t.Context(), link); len(workers) != 0 || code != "" {
		t.Fatalf("retired source gained a worker: %v %q", workers, code)
	}
}

func TestGroupAdoptableRunsKeepsInventoryOrder(t *testing.T) {
	_, home := takeoverFixture(t)
	runs, ok := listTaskfleetRuns(t.Context(), home)
	if !ok || len(runs) != 4 {
		t.Fatalf("inventory: %d rows, available=%v", len(runs), ok)
	}
	// Move one worker to another conversation, and interleave an adopted
	// cross-repository worker with the creator's own workers in list order.
	adopted := runs[0]
	adopted.ID = takeoverUnknownID
	adopted.SourceRepo += "-sibling"
	adopted.adoptedBy = takeoverOld
	runs[0].adoptedBy = turnTestID
	runs = append([]nativeSpinoff{runs[0], adopted}, runs[1:]...)
	groups := groupAdoptableRuns(runs)
	if old, current := groups[takeoverOld], groups[turnTestID]; len(old) != 2 || old[0].ID != adopted.ID || old[1].ID != takeoverSecond || len(current) != 1 || current[0].ID != takeoverWorker {
		t.Fatalf("wrong owner, eligibility or order: %+v", groups)
	}
	if len(runs) != 5 || runs[3].ID != takeoverUnit || runs[4].ID != takeoverCaller {
		t.Fatal("grouping modified the full inventory")
	}
}

func TestHandoffRunMoveKeepsNewerTakeovers(t *testing.T) {
	c, home := takeoverFixture(t)
	link := handoffLink{From: takeoverOld, To: turnTestID}
	workers, code := c.handoffWorkers(t.Context(), link)
	if code != "" || len(workers) != 2 || workers[0].ID != takeoverWorker || workers[1].ID != takeoverSecond {
		t.Fatalf("bad handoff selection: %q %+v", code, workers)
	}
	const third = "77777777-7777-4777-8777-777777777777"
	workers[1].Creator.SessionID = third // originally adopted by the source
	owners, err := readRunOwners(home)
	if err != nil {
		t.Fatal(err)
	}
	at := time.Now().UTC().Format(time.RFC3339Nano)
	owners.set(workers[1], "pi:"+link.From, "pi:"+third, at)
	// An explicit takeover between dispatch and archive wins.
	owners.set(workers[0], "pi:"+third, "pi:"+link.From, at)
	if err := saveRunOwners(home, owners); err != nil {
		t.Fatal(err)
	}
	got, changed, code := handoffRunOwners(home, link, workers)
	if code != "" || !changed || len(got.Runs) != 2 || got.Runs[takeoverWorker].Conversation != "pi:"+third || got.Runs[takeoverSecond].Conversation != "pi:"+link.To {
		t.Fatalf("bad handoff ownership: %q %+v", code, got.Runs)
	}
}

func postRuns(c *ConversationController, id, generation, body string) *httptest.ResponseRecorder {
	query := "current=true&id=pi:" + id + "&workspace_id=ws_example123&generation=" + generation
	r := httptest.NewRequest("POST", AgentRunsPath+"?"+query, strings.NewReader(body))
	w := httptest.NewRecorder()
	c.agentRunsUpdate(w, r)
	return w
}

type takeoverReply struct {
	Applied     bool          `json:"applied"`
	DryRun      bool          `json:"dry_run"`
	Runs        []runTakeover `json:"runs"`
	EventCursor string        `json:"event_cursor"`
}

func decodeTakeover(t *testing.T, w *httptest.ResponseRecorder) takeoverReply {
	t.Helper()
	if w.Code != 200 {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	var reply takeoverReply
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil {
		t.Fatal(err)
	}
	return reply
}

// owner says which conversation Habitat attributes a run to now, as every
// attribution path sees it.
func owner(t *testing.T, c *ConversationController, home, id string) string {
	t.Helper()
	runs, ok := listTaskfleetRuns(t.Context(), home)
	if !ok {
		t.Fatal("inventory unreadable")
	}
	for _, r := range runs {
		if r.ID != id {
			continue
		}
		for _, s := range []string{turnTestID, takeoverOld} {
			if belongsSpinoff(r, nativeSession{id: s}) {
				return s
			}
		}
		return ""
	}
	t.Fatalf("run %s missing", id)
	return ""
}

// The new conductor takes a run over from the conversation that created it:
// the run is then the new conversation's own and no longer the old one's,
// in a record of Habitat's own beside the person's preferences. Repeating it
// changes and publishes nothing.
func TestRunTakeoverMovesTheRunToTheCurrentConversation(t *testing.T) {
	c, home := takeoverFixture(t)
	if got := owner(t, c, home, takeoverWorker); got != takeoverOld {
		t.Fatalf("before: %q", got)
	}
	w := postRuns(c, turnTestID, sectionGeneration, `{"runs":["`+takeoverWorker+`"]}`)
	matchesSchema(t, "agent-runs.schema.json", w.Body.String())
	reply := decodeTakeover(t, w)
	if !reply.Applied || reply.DryRun || len(reply.Runs) != 1 || reply.Runs[0].Outcome != "taken_over" || reply.Runs[0].Previous != "pi:"+takeoverOld || reply.Runs[0].Title != "Worker" || reply.EventCursor == "" {
		t.Fatalf("reply %+v", reply)
	}
	if got := owner(t, c, home, takeoverWorker); got != turnTestID {
		t.Fatalf("after: %q", got)
	}
	if got := owner(t, c, home, takeoverSecond); got != takeoverOld {
		t.Fatalf("an unnamed run moved: %q", got)
	}
	stored, err := readRunOwners(home)
	if err != nil || stored.Runs[takeoverWorker].Conversation != "pi:"+turnTestID || stored.Runs[takeoverWorker].Previous != "pi:"+takeoverOld {
		t.Fatalf("record %+v %v", stored, err)
	}
	st, err := os.Stat(runOwnersPath(home))
	if err != nil || st.Mode().Perm() != 0600 {
		t.Fatalf("record file %v %v", st, err)
	}
	before, _ := os.ReadFile(runOwnersPath(home))
	again := decodeTakeover(t, postRuns(c, turnTestID, sectionGeneration, `{"runs":["`+takeoverWorker+`"]}`))
	if !again.Applied || again.Runs[0].Outcome != "unchanged" || again.Runs[0].Previous != "" || again.EventCursor != "" {
		t.Fatalf("repeat %+v", again)
	}
	if after, _ := os.ReadFile(runOwnersPath(home)); string(after) != string(before) {
		t.Fatal("a repeat rewrote the record")
	}

	// Handing it back to the conversation that created it needs no record:
	// Taskfleet's creator says the same.
	back := decodeTakeover(t, postRuns(c, takeoverOld, takeoverOldGen, `{"runs":["`+takeoverWorker+`"]}`))
	if !back.Applied || back.Runs[0].Outcome != "taken_over" || back.Runs[0].Previous != "pi:"+turnTestID {
		t.Fatalf("hand back %+v", back)
	}
	if got := owner(t, c, home, takeoverWorker); got != takeoverOld {
		t.Fatalf("handed back: %q", got)
	}
	if stored, _ := readRunOwners(home); len(stored.Runs) != 0 {
		t.Fatalf("handed-back record kept: %+v", stored)
	}
}

func TestRunTakeoverRefusesWhilePreviousOwnerIsArchiving(t *testing.T) {
	c, home := takeoverFixture(t)
	c.archiving = map[string]bool{takeoverOld: true}
	w := postRuns(c, turnTestID, sectionGeneration, `{"runs":["`+takeoverWorker+`"]}`)
	if w.Code != 409 || !strings.Contains(w.Body.String(), `"code":"archive_in_progress"`) {
		t.Fatalf("takeover during source archive: %d %s", w.Code, w.Body.String())
	}
	if got := owner(t, c, home, takeoverWorker); got != takeoverOld {
		t.Fatalf("takeover moved run while source archived: %q", got)
	}
}

// One unknown run (not in the person's own inventory, which is all a run of
// another person can be) or one the conversation cannot own refuses the
// whole command, and a dry run stores nothing.
func TestRunTakeoverIsAllOrNothingAndOnlyForOwnTopLevelRuns(t *testing.T) {
	c, home := takeoverFixture(t)
	for body, want := range map[string]map[string]string{
		`{"runs":["` + takeoverSecond + `","` + takeoverUnknownID + `"]}`: {takeoverSecond: "taken_over", takeoverUnknownID: "not_found"},
		`{"runs":["` + takeoverSecond + `","` + takeoverUnit + `"]}`:      {takeoverSecond: "taken_over", takeoverUnit: "not_adoptable"},
		`{"runs":["` + takeoverCaller + `"]}`:                             {takeoverCaller: "not_adoptable"},
		`{"runs":["` + takeoverSecond + `"],"dry_run":true}`:              {takeoverSecond: "taken_over"},
	} {
		w := postRuns(c, turnTestID, sectionGeneration, body)
		matchesSchema(t, "agent-runs.schema.json", w.Body.String())
		reply := decodeTakeover(t, w)
		if reply.Applied || reply.EventCursor != "" || len(reply.Runs) != len(want) {
			t.Fatalf("%s: %+v", body, reply)
		}
		for _, r := range reply.Runs {
			if want[r.RunID] != r.Outcome {
				t.Fatalf("%s: %s is %s", body, r.RunID, r.Outcome)
			}
		}
		if got := owner(t, c, home, takeoverSecond); got != takeoverOld {
			t.Fatalf("%s moved a run: %q", body, got)
		}
		if _, err := os.Stat(runOwnersPath(home)); !os.IsNotExist(err) {
			t.Fatalf("%s wrote a record", body)
		}
	}
}

// Only the conversation's own live launch takes runs, into itself; the
// request names exact runs, each once.
func TestRunTakeoverRefusesWithoutTheLiveLaunch(t *testing.T) {
	c, home := takeoverFixture(t)
	if w := postRuns(c, turnTestID, takeoverOldGen, `{"runs":["`+takeoverWorker+`"]}`); w.Code != 409 || !strings.Contains(w.Body.String(), "current_context_stale") {
		t.Fatalf("stale launch: %d %s", w.Code, w.Body.String())
	}
	r := httptest.NewRequest("POST", AgentRunsPath+"?id=pi:"+turnTestID, strings.NewReader(`{"runs":["`+takeoverWorker+`"]}`))
	w := httptest.NewRecorder()
	c.agentRunsUpdate(w, r)
	if w.Code != 400 {
		t.Fatalf("without current: %d", w.Code)
	}
	many := make([]string, 21)
	for i := range many {
		many[i] = `"01m53wnktnxb4w2xgdd79a6` + string("0123456789abcdefghjkmnpqrstvwxyz"[i]) + `de"`
	}
	for _, body := range []string{
		`{}`,
		`{"runs":[]}`,
		`{"runs":["01m521vc"]}`,
		`{"runs":["helper-name"]}`,
		`{"runs":["` + takeoverWorker + `","` + takeoverWorker + `"]}`,
		`{"runs":[` + strings.Join(many, ",") + `]}`,
		`{"runs":["` + takeoverWorker + `"],"conversation":"pi:` + takeoverOld + `"}`,
		`{"runs":["` + takeoverWorker + `"]} {}`,
	} {
		if w := postRuns(c, turnTestID, sectionGeneration, body); w.Code != 400 {
			t.Errorf("%s: %d", body, w.Code)
		}
	}
	if got := owner(t, c, home, takeoverWorker); got != takeoverOld {
		t.Fatalf("a refusal moved the run: %q", got)
	}
}

// The worker list reads the record: the run is listed in the conversation
// that took it over and no longer in the one that created it. An unreadable
// record leaves the creator in charge rather than hiding the run.
func TestRunTakeoverMovesTheWorkerList(t *testing.T) {
	c, home := takeoverFixture(t)
	if w := postRuns(c, turnTestID, sectionGeneration, `{"runs":["`+takeoverWorker+`"]}`); w.Code != 200 {
		t.Fatal(w.Code)
	}
	cfg := c.cfg
	cfg.Home = home
	sessions := []nativeSession{{id: turnTestID, state: "readable"}, {id: takeoverOld, state: "readable"}}
	h := historyHandlerWithReader(cfg, func(*http.Request) bool { return true }, func(transport.Config) ([]nativeSession, error) { return sessions, nil })
	list := func(id string) string {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+id+"/spinoffs", nil))
		if w.Code != 200 {
			t.Fatalf("%s: %d %s", id, w.Code, w.Body.String())
		}
		return w.Body.String()
	}
	if got := list(turnTestID); !strings.Contains(got, takeoverWorker) || strings.Contains(got, takeoverSecond) {
		t.Fatalf("new conversation: %s", got)
	}
	if got := list(takeoverOld); strings.Contains(got, takeoverWorker) || !strings.Contains(got, takeoverSecond) {
		t.Fatalf("old conversation: %s", got)
	}
	if err := os.WriteFile(runOwnersPath(home), []byte("not json"), 0600); err != nil {
		t.Fatal(err)
	}
	if got := owner(t, c, home, takeoverWorker); got != takeoverOld {
		t.Fatalf("unreadable record: %q", got)
	}
	// A later takeover refuses to overwrite a record it cannot read.
	if w := postRuns(c, turnTestID, sectionGeneration, `{"runs":["`+takeoverSecond+`"]}`); w.Code != 503 {
		t.Fatalf("overwrote an unreadable record: %d", w.Code)
	}
}

// The snapshot's Taskfleet listing cache stamps the record, so a takeover
// shows at once although no Taskfleet record changed.
func TestRunTakeoverInvalidatesTheListingCache(t *testing.T) {
	c, home := takeoverFixture(t)
	binary := taskfleetBinary(home)
	before, ok := taskfleetStamp(home, binary)
	if !ok {
		t.Fatal("unstamped")
	}
	if w := postRuns(c, turnTestID, sectionGeneration, `{"runs":["`+takeoverWorker+`"]}`); w.Code != 200 {
		t.Fatal(w.Code)
	}
	if after, ok := taskfleetStamp(home, binary); !ok || after == before {
		t.Fatal("the stamp missed the takeover")
	}
}

// A full record gives way only for runs that no longer exist; a record of a
// run that still exists is never dropped to make room, so the new takeover is
// refused instead and nothing changes.
func TestRunTakeoverNeverDropsARunThatStillExists(t *testing.T) {
	c, home := takeoverFixture(t)
	const alphabet = "0123456789abcdefghjkmnpqrstvwxyz"
	gone := runOwners{SchemaVersion: 1, Runs: map[string]runOwnerRecord{}}
	byID := map[string]nativeSpinoff{}
	for i := 0; len(gone.Runs) < maxRunOwners; i++ {
		id := "01m53wnktnxb4w2xgdd79a" + string(alphabet[i/32/32%32]) + string(alphabet[i/32%32]) + string(alphabet[i%32]) + "z"
		gone.Runs[id] = runOwnerRecord{Conversation: "pi:" + takeoverOld, At: "2026-11-01T00:00:00Z"}
		byID[id] = nativeSpinoff{ID: id}
	}
	if err := saveRunOwners(home, gone); err != nil {
		t.Fatal(err)
	}
	// None of those runs is in the inventory any more: they give way.
	if w := postRuns(c, turnTestID, sectionGeneration, `{"runs":["`+takeoverWorker+`"]}`); w.Code != 200 {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	if stored, _ := readRunOwners(home); len(stored.Runs) != 1 || stored.Runs[takeoverWorker].Conversation != "pi:"+turnTestID {
		t.Fatalf("kept %d records", len(stored.Runs))
	}
	// All of them still exist: the new takeover is refused, none dropped.
	full, _ := readRunOwners(home)
	for id, r := range gone.Runs {
		full.Runs[id] = r
	}
	delete(full.Runs, takeoverWorker)
	if err := saveRunOwners(home, full); err != nil {
		t.Fatal(err)
	}
	byID[takeoverSecond] = nativeSpinoff{ID: takeoverSecond}
	if status, code := recordRunOwners(home, full, "pi:"+turnTestID, []runTakeover{{RunID: takeoverSecond, Outcome: "taken_over"}}, byID, time.Now()); status != 409 || code != "run_owners_full" {
		t.Fatalf("%d %s", status, code)
	}
	if stored, _ := readRunOwners(home); len(stored.Runs) != maxRunOwners {
		t.Fatalf("a refusal changed the record: %d", len(stored.Runs))
	}
}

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
)

const (
	archiveWorkerRun   = "01m53wnktnxb4w2xgdd79a66de"
	archiveWorkerOther = "01m521vczarx5bkx086n64t1t2"
	archiveOtherConv   = "33333333-3333-4333-8333-333333333333"
)

type fakeArchiveTaskfleet struct {
	t    *testing.T
	home string
	dir  string
}

func newFakeArchiveTaskfleet(t *testing.T, home string) *fakeArchiveTaskfleet {
	t.Helper()
	dir := filepath.Join(home, ".fake-tf")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	bin := filepath.Join(home, ".local", "bin")
	if err := os.MkdirAll(bin, 0700); err != nil {
		t.Fatal(err)
	}
	script := `#!/bin/sh
d="$HOME/.fake-tf"
printf '%s\n' "$*" >> "$d/calls"
case "$1 $2" in
  "run list") cat "$d/list.json" ;;
  "run show") cat "$d/show-$3.json" ;;
  "run cancel")
    exec python3 - "$d" "$3" "$*" <<'PY'
import json, pathlib, sys
d = pathlib.Path(sys.argv[1])
root = sys.argv[2]
args = sys.argv[3]
behavior_file = d / ("cancel-" + root)
behavior = behavior_file.read_text().strip() if behavior_file.exists() else "stop"
list_path = d / "list.json"
try:
    listed = json.loads(list_path.read_text())
    runs = {r["run_id"]: r for r in listed["data"]["runs"]}
except Exception:
    runs = {}
root_show = d / ("show-" + root + ".json")
if root_show.exists():
    runs[root] = json.loads(root_show.read_text())["data"]

seen = set()
order = []
queue = [(root, 0)]
while queue:
    rid, depth = queue.pop(0)
    if rid in seen or rid not in runs:
        continue
    seen.add(rid)
    order.append((rid, depth))
    kids = []
    for cid, r in runs.items():
        if cid in seen:
            continue
        if r.get("created_by_run_id") == rid or r.get("parent_run_id") == rid:
            kids.append(cid)
    for cid in sorted(kids):
        queue.append((cid, depth + 1))

def save():
    for rid, r in runs.items():
        show = d / ("show-" + rid + ".json")
        if show.exists():
            show.write_text(json.dumps({"schema_version": 1, "data": r}) + "\n")
    listed = {"schema_version": 1, "data": {"runs": list(runs.values())}}
    if list_path.parent.exists():
        list_path.write_text(json.dumps(listed) + "\n")

complete = True
tree = []
for rid, depth in order:
    r = runs[rid]
    status = r.get("status", "running")
    outcome, proven, reason = "stopped", True, None
    if behavior == "stop":
        if status in ("done", "failed", "cancelled"):
            outcome, proven = "already_ended", True
        else:
            r["status"] = "cancelled"
            status = "cancelled"
    elif behavior == "already_terminal":
        r["status"] = "done"
        status = "done"
        outcome, proven = "already_ended", True
    elif behavior == "fail":
        complete = False
        outcome, proven, reason = "not_stopped", False, "worker_stop_failed: synthetic worker stop failure"
    elif behavior == "cancelled_alive":
        r["status"] = "cancelled"
        status = "cancelled"
        complete = False
        outcome, proven, reason = "not_stopped", False, "run or worker was not proven ended"
    elif behavior == "already_cancelled":
        outcome, proven = "stopped", True
    elif behavior == "still_running":
        complete = False
        outcome, proven, reason = "not_stopped", False, "run or worker was not proven ended"
    elif behavior == "child_not_stopped":
        if rid == root:
            r["status"] = "cancelled"
            r["supervisor"] = {"state": "dead"}
            status = "cancelled"
        else:
            complete = False
            outcome, proven, reason = "not_stopped", False, "worker_stop_failed: synthetic child still running"
    else:
        sys.exit(2)
    row = {
        "run_id": rid,
        "title": r.get("title", rid),
        "depth": depth,
        "parent_run_id": r.get("parent_run_id"),
        "created_by_run_id": r.get("created_by_run_id"),
        "status": status,
        "outcome": outcome,
        "proven_ended": proven,
    }
    if reason is not None:
        row["reason"] = reason
    tree.append(row)
if behavior != "already_terminal":
    save()
print(json.dumps({"schema_version": 1, "data": {"run_id": root, "dry_run": False, "complete": complete, "runs": tree}}))
if not complete:
    sys.exit(1)
PY
    ;;
  "run interrupt")
    id="$3"
    behavior=$(cat "$d/interrupt-$id" 2>/dev/null || echo stop)
    case "$behavior" in
      stop)
        if grep -q '"round_state":"waiting"' "$d/show-$id.json" 2>/dev/null && grep -q '"worker_running":false' "$d/show-$id.json" 2>/dev/null; then
          printf '{"schema_version":1,"data":{"run_id":"%s","node_id":"n-0001","resident_name":"helper","harness":"pi","attempt":0,"outcome":"between-rounds","round":1,"worker_state":"exited","signals":[],"next":"the worker is between rounds"}}\n' "$id"
          exit 0
        fi
        for f in "$d/show-$id.json" "$d/list.json"; do
          sed 's/"round_state":"working"/"round_state":"waiting"/g; s/"worker_running":true/"worker_running":false/g' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
        done
        printf '{"schema_version":1,"data":{"run_id":"%s","node_id":"n-0001","resident_name":"helper","harness":"pi","attempt":0,"outcome":"interrupted","round":1,"worker_state":"live","signals":["SIGTERM"],"event_seq":1,"next":"the worker is between rounds"}}\n' "$id"
        ;;
      between_rounds)
        for f in "$d/show-$id.json" "$d/list.json"; do
          sed 's/"round_state":"working"/"round_state":"waiting"/g; s/"worker_running":true/"worker_running":false/g' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
        done
        printf '{"schema_version":1,"data":{"run_id":"%s","node_id":"n-0001","resident_name":"helper","harness":"pi","attempt":0,"outcome":"between-rounds","round":1,"worker_state":"exited","signals":[],"next":"the worker is between rounds"}}\n' "$id"
        ;;
      gone_told_missing)
        for f in "$d/show-$id.json" "$d/list.json"; do
          sed 's/"round_state":"working"/"round_state":"waiting"/g' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
        done
        printf '{"schema_version":1,"data":{"run_id":"%s","node_id":"n-0001","resident_name":"helper","harness":"pi","attempt":0,"outcome":"interrupted","round":1,"worker_state":"live","signals":["SIGTERM"],"next":"the worker is between rounds"}}\n' "$id"
        ;;
      round_reported)
        for f in "$d/show-$id.json" "$d/list.json"; do
          sed 's/"round_state":"working"/"round_state":"waiting"/g; s/"worker_running":true/"worker_running":false/g' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
        done
        printf '{"schema_version":1,"data":{"run_id":"%s","node_id":"n-0001","resident_name":"helper","harness":"pi","attempt":0,"outcome":"round-reported","round":1,"worker_state":"live","signals":[],"next":"the worker already reported its round and is stopping"}}\n' "$id"
        ;;
      round_reported_running)
        for f in "$d/show-$id.json" "$d/list.json"; do
          sed 's/"round_state":"working"/"round_state":"waiting"/g' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
        done
        printf '{"schema_version":1,"data":{"run_id":"%s","node_id":"n-0001","resident_name":"helper","harness":"pi","attempt":0,"outcome":"round-reported","round":1,"worker_state":"live","signals":[],"next":"the worker already reported its round and is stopping"}}\n' "$id"
        ;;
      round_reported_gone)
        for f in "$d/show-$id.json" "$d/list.json"; do
          sed 's/"round_state":"working"/"round_state":"waiting"/g' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
        done
        printf '{"schema_version":1,"data":{"run_id":"%s","node_id":"n-0001","resident_name":"helper","harness":"pi","attempt":0,"outcome":"round-reported","round":1,"worker_state":"gone","signals":[],"next":"the worker already reported its round and is stopping"}}\n' "$id"
        ;;
      interrupt_recorded)
        for f in "$d/show-$id.json" "$d/list.json"; do
          sed 's/"round_state":"working"/"round_state":"waiting"/g; s/"worker_running":true/"worker_running":false/g' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
        done
        printf '{"schema_version":1,"data":{"run_id":"%s","node_id":"n-0001","resident_name":"helper","harness":"pi","attempt":0,"outcome":"interrupt-recorded","round":1,"worker_state":"live","signals":[],"event_seq":1,"next":"The owner is draining; wait for verified shutdown before land or the next message."}}\n' "$id"
        ;;
      not_active)
        printf '{"schema_version":1,"error":{"code":"worker_not_active","message":"run is terminal; there is no round to interrupt","invalid_value":"%s"}}\n' "$id" >&2
        exit 1
        ;;
      fail|still_running)
        printf '{"schema_version":1,"error":{"code":"worker_still_running","message":"the interrupted round was recorded, but its worker has not exited","invalid_value":"%s"}}\n' "$id" >&2
        exit 1
        ;;
      *) exit 1 ;;
    esac
    ;;
  *) exit 1 ;;
esac
`
	if err := os.WriteFile(filepath.Join(bin, "taskfleet"), []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	f := &fakeArchiveTaskfleet{t: t, home: home, dir: dir}
	f.setRuns(nil)
	return f
}

func (f *fakeArchiveTaskfleet) setRuns(runs []map[string]any) {
	f.t.Helper()
	if runs == nil {
		runs = []map[string]any{}
	}
	b, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"runs": runs}})
	if err := os.WriteFile(filepath.Join(f.dir, "list.json"), b, 0600); err != nil {
		f.t.Fatal(err)
	}
	for _, r := range runs {
		id, _ := r["run_id"].(string)
		show, _ := json.Marshal(map[string]any{"schema_version": 1, "data": r})
		if err := os.WriteFile(filepath.Join(f.dir, "show-"+id+".json"), show, 0600); err != nil {
			f.t.Fatal(err)
		}
	}
}

func (f *fakeArchiveTaskfleet) cancelAs(id, behavior string) {
	f.t.Helper()
	if err := os.WriteFile(filepath.Join(f.dir, "cancel-"+id), []byte(behavior), 0600); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fakeArchiveTaskfleet) interruptAs(id, behavior string) {
	f.t.Helper()
	if err := os.WriteFile(filepath.Join(f.dir, "interrupt-"+id), []byte(behavior), 0600); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fakeArchiveTaskfleet) calls() string {
	b, _ := os.ReadFile(filepath.Join(f.dir, "calls"))
	return string(b)
}

func (f *fakeArchiveTaskfleet) status(id string) string {
	b, _ := os.ReadFile(filepath.Join(f.dir, "show-"+id+".json"))
	var reply struct {
		Data struct {
			Status string `json:"status"`
		} `json:"data"`
	}
	_ = json.Unmarshal(b, &reply)
	return reply.Data.Status
}

func archiveWorkerRunJSON(creator, title, status string) map[string]any {
	return map[string]any{
		"run_id": archiveWorkerRun, "kind": "spinoff", "title": title, "status": status,
		"agent_owner": "taskfleet", "source_repo": "/synthetic/project", "source_branch": "main",
		"created_by_session": map[string]string{"harness": "pi", "session_id": creator},
		"supervisor":         map[string]string{"state": "alive"},
		"node_transcripts":   []any{},
	}
}

func (h *heldHarness) idleConversation(c *ConversationController, text string) string {
	h.t.Helper()
	id := h.create(c)
	h.converse(c, id, text, activityCommand(1))
	h.quiescent(c, id)
	return id
}

func (h *heldHarness) archiveWorkerAttempt(c *ConversationController, id string, stops []archiveProcessStop, workers []archiveWorkerStop, skip bool) *httptest.ResponseRecorder {
	h.t.Helper()
	return h.archiveAllAttempt(c, id, stops, workers, nil, skip)
}

func (h *heldHarness) archiveAllAttempt(c *ConversationController, id string, stops []archiveProcessStop, workers []archiveWorkerStop, sharing []string, skip bool) *httptest.ResponseRecorder {
	h.t.Helper()
	sessions, err := nativeSessions(c.nativeCfg())
	if err != nil {
		h.t.Fatal(err)
	}
	token := ""
	for _, n := range sessions {
		if n.id == id {
			token = archiveObservation(n)
		}
	}
	w := httptest.NewRecorder()
	c.archiveInput(context.Background(), w, id, archiveRequest{
		WorkspaceID: h.workspace, Archived: true, ObservationToken: token, PreviousArchive: "active",
		StopProcesses: stops, StopWorkers: workers, EndSharing: sharing, SkipWorkers: skip,
	})
	return w
}

func archiveWorkerWires(t *testing.T, details map[string]any, field string) []map[string]any {
	t.Helper()
	raw, _ := details[field].([]any)
	out := make([]map[string]any, 0, len(raw))
	for _, item := range raw {
		if m, ok := item.(map[string]any); ok {
			out = append(out, m)
		}
	}
	return out
}

func TestArchiveAsksForAndStopsAnOwnedWorkerByTitle(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Pakkasin kuvat")
	tf := newFakeArchiveTaskfleet(t, h.root)
	tf.setRuns([]map[string]any{archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")})

	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if refused.Code != 409 || code != "worker_stop_required" || len(workers) != 1 || workers[0]["title"] != "Kuvien pakkaus" || workers[0]["run_id"] != archiveWorkerRun || workers[0]["round"] != float64(0) || workers[0]["started_workers"] != float64(0) {
		t.Fatalf("unagreed worker archive: %d %s", refused.Code, refused.Body.String())
	}
	if strings.Contains(fakeCalls(tf), "run cancel") {
		t.Fatalf("refused archive cancelled the worker: %s", fakeCalls(tf))
	}
	if !h.live(c, id) {
		t.Fatal("refused archive stopped Pi")
	}

	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"title":"Kuvien pakkaus"`) || !strings.Contains(agreed.Body.String(), `"stopped_workers"`) {
		t.Fatalf("agreed worker archive: %d %s", agreed.Code, agreed.Body.String())
	}
	if !strings.Contains(fakeCalls(tf), "run cancel "+archiveWorkerRun+" --with-children") || tf.status(archiveWorkerRun) != "cancelled" {
		t.Fatalf("worker was not cancelled and proved: calls=%s status=%s", fakeCalls(tf), tf.status(archiveWorkerRun))
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
}

func fakeCalls(f *fakeArchiveTaskfleet) string { return f.calls() }

func TestArchiveAsksForWorkerEvenWhenPiIsStopped(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Nukkuva keskustelu")
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.stop(w, r, id) }, ""); w.Code != 200 {
		t.Fatalf("stop: %d %s", w.Code, w.Body.String())
	}
	h.eventually("Pi stopped", func() bool { return h.stopped(c, id) })
	tf := newFakeArchiveTaskfleet(t, h.root)
	tf.setRuns([]map[string]any{archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")})
	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	if refused.Code != 409 || code != "worker_stop_required" || len(archiveWorkerWires(t, details, "workers")) != 1 {
		t.Fatalf("rested conversation worker refusal: %d %s", refused.Code, refused.Body.String())
	}
	if strings.Contains(tf.calls(), "run cancel") {
		t.Fatalf("refused archive cancelled worker: %s", tf.calls())
	}
	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"stopped_workers"`) || tf.status(archiveWorkerRun) != "cancelled" {
		t.Fatalf("rested conversation worker archive: %d %s status=%s", agreed.Code, agreed.Body.String(), tf.status(archiveWorkerRun))
	}
}

func TestArchiveRefusesWorkerWithoutAgreementWhenDaemonHasNoSession(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Istunto katosi")
	tf := newFakeArchiveTaskfleet(t, h.root)
	tf.setRuns([]map[string]any{archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")})
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.stop(w, r, id) }, ""); w.Code != 200 {
		t.Fatalf("stop: %d %s", w.Code, w.Body.String())
	}
	h.eventually("Pi stopped", func() bool { return h.stopped(c, id) })
	c.mu.Lock()
	delete(c.sessions, id)
	c.mu.Unlock()
	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	if refused.Code != 409 || code != "worker_stop_required" || len(archiveWorkerWires(t, details, "workers")) != 1 || strings.Contains(tf.calls(), "run cancel") {
		t.Fatalf("no-session unagreed archive: %d %s calls=%s", refused.Code, refused.Body.String(), tf.calls())
	}
	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"stopped_workers"`) {
		t.Fatalf("no-session agreed archive: %d %s", agreed.Code, agreed.Body.String())
	}
}

func TestArchiveRefusesTaskfleetListWarnings(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Varoitus")
	tf := newFakeArchiveTaskfleet(t, h.root)
	warned := `{"schema_version":1,"data":{"runs":[]},"warnings":["synthetic warning"]}`
	if err := os.WriteFile(filepath.Join(tf.dir, "list.json"), []byte(warned), 0600); err != nil {
		t.Fatal(err)
	}
	// Warm the daemon cache with the warned listing too: neither cached nor
	// fresh warned state may read as an empty inventory.
	if _, ok := c.facts.taskfleet.list(context.Background(), h.root); !ok {
		t.Fatal("warned listing should still warm the display cache")
	}
	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, _ := archiveRefusal(t, refused.Body.String())
	if refused.Code != 409 || code != "worker_state_unknown" || strings.Contains(tf.calls(), "run cancel") {
		t.Fatalf("warned listing archive: %d %s calls=%s", refused.Code, refused.Body.String(), tf.calls())
	}
	skipped := h.archiveWorkerAttempt(c, id, nil, nil, true)
	if skipped.Code != 200 || !strings.Contains(skipped.Body.String(), `"workers_skipped":true`) {
		t.Fatalf("skip warned listing archive: %d %s", skipped.Code, skipped.Body.String())
	}
}

func TestArchiveRetriesACancelledRunWhoseWorkerStopFailed(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Uusi yritys")
	tf := newFakeArchiveTaskfleet(t, h.root)
	tf.setRuns([]map[string]any{archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")})
	tf.cancelAs(archiveWorkerRun, "cancelled_alive")
	first := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, false)
	code, details := archiveRefusal(t, first.Body.String())
	if first.Code != 409 || code != "archive_worker_stop_failed" || len(archiveWorkerWires(t, details, "remaining_workers")) != 1 || tf.status(archiveWorkerRun) != "cancelled" {
		t.Fatalf("first failed stop: %d %s status=%s", first.Code, first.Body.String(), tf.status(archiveWorkerRun))
	}
	// Taskfleet recorded cancelled before its stop failed. The retry must ask
	// again, not pass over the still-live supervisor silently.
	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details = archiveRefusal(t, refused.Body.String())
	if refused.Code != 409 || code != "worker_stop_required" || len(archiveWorkerWires(t, details, "workers")) != 1 {
		t.Fatalf("retry without agreement: %d %s", refused.Code, refused.Body.String())
	}
	tf.cancelAs(archiveWorkerRun, "already_cancelled")
	second := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, false)
	if second.Code != 200 || !strings.Contains(second.Body.String(), `"stopped_workers"`) {
		t.Fatalf("converging retry: %d %s", second.Code, second.Body.String())
	}
}

func TestArchiveCancelsACancelledHelperWithLiveSupervisorAsAWorker(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Peruttu avustaja")
	tf := newFakeArchiveTaskfleet(t, h.root)
	run := archiveWorkerRunJSON(id, "Kuvien pakkaus", "cancelled")
	run["resident"] = map[string]any{"name": "kuvien-pakkaus", "round_state": "working", "rounds_reported": 2, "worker_running": true}
	tf.setRuns([]map[string]any{run})
	tf.cancelAs(archiveWorkerRun, "already_cancelled")

	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if refused.Code != 409 || code != "worker_stop_required" || len(workers) != 1 || workers[0]["round"] != float64(0) {
		t.Fatalf("cancelled helper refusal: %d %s", refused.Code, refused.Body.String())
	}
	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"round":0`) {
		t.Fatalf("cancelled helper archive: %d %s", agreed.Code, agreed.Body.String())
	}
	if !strings.Contains(fakeCalls(tf), "run cancel "+archiveWorkerRun) || strings.Contains(fakeCalls(tf), "run interrupt") {
		t.Fatalf("cancelled helper not cancelled: %s", fakeCalls(tf))
	}
}

func TestArchiveAsksOnceForProcessesWorkersAndSharingTogether(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Käynnistä ja palkkaa")
	tf := newFakeArchiveTaskfleet(t, h.root)
	tf.setRuns([]map[string]any{archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")})
	now := time.Now().UTC().Format(time.RFC3339Nano)
	record := emptyMembership()
	record.Generation = 1
	record.Conversations["pi:"+id] = &membershipSettings{
		Cwd: filepath.Join(h.root, "src", "project"),
		Members: []memberRecord{{
			Subject: "github:1001", DisplayName: "Example Participant", Role: roleParticipant,
			State: stateInvited, Generation: 1, InvitedAt: now, UpdatedAt: now,
		}},
	}
	if err := saveMembership(h.root, record); err != nil {
		t.Fatal(err)
	}

	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	if refused.Code != 409 || code != "process_stop_required" || len(archiveProcessIDs(details, "processes")) != 1 ||
		len(archiveWorkerWires(t, details, "workers")) != 1 || len(archiveWorkerWires(t, details, "participants")) != 1 {
		t.Fatalf("combined refusal: %d %s", refused.Code, refused.Body.String())
	}
	// Agreeing to only processes asks again with the worker and person named.
	onlyProcess := h.archiveAllAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}}, nil, nil, false)
	code, details = archiveRefusal(t, onlyProcess.Body.String())
	if onlyProcess.Code != 409 || code != "worker_stop_required" || len(archiveWorkerWires(t, details, "workers")) != 1 ||
		len(archiveProcessIDs(details, "processes")) != 1 || len(archiveWorkerWires(t, details, "participants")) != 1 {
		t.Fatalf("worker-second refusal kept one combined question: %d %s", onlyProcess.Code, onlyProcess.Body.String())
	}
	// Agreeing to processes and workers still asks about the person.
	noSharing := h.archiveAllAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}}, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, nil, false)
	code, details = archiveRefusal(t, noSharing.Body.String())
	if noSharing.Code != 409 || code != "sharing_end_required" || len(archiveWorkerWires(t, details, "participants")) != 1 {
		t.Fatalf("sharing-last refusal: %d %s", noSharing.Code, noSharing.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("refused combined archive stopped Pi")
	}
	// Agreeing to all three stops everything, ends sharing and archives once.
	agreed := h.archiveAllAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}}, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, []string{"github:1001"}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"stopped_processes"`) ||
		!strings.Contains(agreed.Body.String(), `"stopped_workers"`) || !strings.Contains(agreed.Body.String(), `"sharing_ended"`) {
		t.Fatalf("agreed combined archive: %d %s", agreed.Code, agreed.Body.String())
	}
	if h.live(c, id) {
		t.Fatal("combined archive kept Pi")
	}
	if record, err := loadMembership(h.root); err != nil || record.Conversations["pi:"+id] != nil {
		t.Fatalf("combined archive kept sharing: %v %v", record.Conversations, err)
	}
}

func TestArchiveLeavesAHelperWaitingBetweenRoundsAlone(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Odota avustajaa")
	tf := newFakeArchiveTaskfleet(t, h.root)
	run := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
	run["resident"] = map[string]any{"name": "kuvien-pakkaus", "round_state": "waiting", "rounds_reported": 2, "worker_running": false}
	tf.setRuns([]map[string]any{run})

	w := h.archiveWorkerAttempt(c, id, nil, nil, false)
	if w.Code != 200 || strings.Contains(w.Body.String(), "stopped_workers") {
		t.Fatalf("waiting helper archive: %d %s", w.Code, w.Body.String())
	}
	if calls := fakeCalls(tf); strings.Contains(calls, "run cancel") || strings.Contains(calls, "run interrupt") {
		t.Fatalf("waiting helper was touched: %s", calls)
	}
	if tf.status(archiveWorkerRun) != "running" {
		t.Fatalf("waiting helper status changed: %s", tf.status(archiveWorkerRun))
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
}

func TestArchiveNamesOnlyTheRunningWorkersOfAWaitingHelper(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Odota avustajaa ja lasta")
	tf := newFakeArchiveTaskfleet(t, h.root)
	run := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
	run["resident"] = map[string]any{"name": "kuvien-pakkaus", "round_state": "waiting", "rounds_reported": 2, "worker_running": false}
	child := map[string]any{
		"run_id": archiveWorkerOther, "kind": "spinoff", "title": "Avustajan osa", "status": "running",
		"agent_owner": "taskfleet", "source_repo": "/synthetic/project", "source_branch": "main",
		"created_by_run_id": archiveWorkerRun, "node_transcripts": []any{},
	}
	tf.setRuns([]map[string]any{run, child})

	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if refused.Code != 409 || code != "worker_stop_required" || len(workers) != 1 || workers[0]["title"] != "Avustajan osa" || workers[0]["round"] != float64(0) {
		t.Fatalf("waiting helper question named the helper or missed its worker: %d %s", refused.Code, refused.Body.String())
	}
	if strings.Contains(fakeCalls(tf), "run interrupt") || strings.Contains(fakeCalls(tf), "run cancel") {
		t.Fatalf("refused archive touched a worker: %s", fakeCalls(tf))
	}
	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerOther, Round: 0}}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"title":"Avustajan osa"`) || strings.Contains(agreed.Body.String(), `"title":"Kuvien pakkaus"`) {
		t.Fatalf("waiting helper worker archive: %d %s", agreed.Code, agreed.Body.String())
	}
	calls := fakeCalls(tf)
	if !strings.Contains(calls, "run cancel "+archiveWorkerOther) || strings.Contains(calls, "run interrupt") {
		t.Fatalf("waiting helper was interrupted or its worker not cancelled: %s", calls)
	}
	if tf.status(archiveWorkerRun) != "running" || tf.status(archiveWorkerOther) != "cancelled" {
		t.Fatalf("waiting helper changed / child not stopped: helper=%s child=%s", tf.status(archiveWorkerRun), tf.status(archiveWorkerOther))
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
}

func TestArchiveInterruptsAWorkingHelperRound(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Anna kierros")
	tf := newFakeArchiveTaskfleet(t, h.root)
	run := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
	run["resident"] = map[string]any{"name": "kuvien-pakkaus", "round_state": "working", "rounds_reported": 2, "worker_running": true}
	tf.setRuns([]map[string]any{run})

	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if refused.Code != 409 || code != "worker_stop_required" || len(workers) != 1 || workers[0]["round"] != float64(3) {
		t.Fatalf("working helper refusal: %d %s", refused.Code, refused.Body.String())
	}
	wrong := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 2}}, false)
	if wrong.Code != 409 || !strings.Contains(wrong.Body.String(), `"round":3`) {
		t.Fatalf("stale helper round accepted: %d %s", wrong.Code, wrong.Body.String())
	}
	if strings.Contains(fakeCalls(tf), "run interrupt") || strings.Contains(fakeCalls(tf), "run cancel") {
		t.Fatalf("refused archive touched the helper: %s", fakeCalls(tf))
	}

	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 3}}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"stopped_workers"`) || !strings.Contains(agreed.Body.String(), `"round":3`) {
		t.Fatalf("working helper archive: %d %s", agreed.Code, agreed.Body.String())
	}
	calls := fakeCalls(tf)
	if !strings.Contains(calls, "run interrupt "+archiveWorkerRun) || strings.Contains(calls, "run cancel") {
		t.Fatalf("helper round was not interrupted: %s", calls)
	}
	if tf.status(archiveWorkerRun) != "running" {
		t.Fatalf("helper was not kept after its round stopped: calls=%s status=%s", calls, tf.status(archiveWorkerRun))
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
}

func TestArchiveInterruptsAHelperRoundAndStopsItsStartedWorkers(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Avustajan lapsi")
	tf := newFakeArchiveTaskfleet(t, h.root)
	run := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
	run["resident"] = map[string]any{"name": "kuvien-pakkaus", "round_state": "working", "rounds_reported": 2, "worker_running": true}
	child := map[string]any{
		"run_id": archiveWorkerOther, "kind": "spinoff", "title": "Avustajan osa", "status": "running",
		"agent_owner": "taskfleet", "source_repo": "/synthetic/project", "source_branch": "main",
		"created_by_run_id": archiveWorkerRun, "node_transcripts": []any{},
	}
	tf.setRuns([]map[string]any{run, child})

	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if refused.Code != 409 || code != "worker_stop_required" || len(workers) != 1 || workers[0]["round"] != float64(3) || workers[0]["started_workers"] != float64(1) {
		t.Fatalf("helper with child question: %d %s", refused.Code, refused.Body.String())
	}
	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 3}}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"title":"Avustajan osa"`) {
		t.Fatalf("helper with child archive: %d %s", agreed.Code, agreed.Body.String())
	}
	calls := fakeCalls(tf)
	if !strings.Contains(calls, "run interrupt "+archiveWorkerRun) || !strings.Contains(calls, "run cancel "+archiveWorkerOther+" --with-children") {
		t.Fatalf("helper child was not stopped after interrupt: %s", calls)
	}
	if tf.status(archiveWorkerRun) != "running" || tf.status(archiveWorkerOther) != "cancelled" {
		t.Fatalf("helper kept / child stopped: helper=%s child=%s", tf.status(archiveWorkerRun), tf.status(archiveWorkerOther))
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
}

func TestArchiveRetriesAHelperWhoseChildDidNotStop(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Avustajan lapsi kesken")
	tf := newFakeArchiveTaskfleet(t, h.root)
	run := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
	run["resident"] = map[string]any{"name": "kuvien-pakkaus", "round_state": "working", "rounds_reported": 2, "worker_running": true}
	child := map[string]any{
		"run_id": archiveWorkerOther, "kind": "spinoff", "title": "Avustajan osa", "status": "running",
		"agent_owner": "taskfleet", "source_repo": "/synthetic/project", "source_branch": "main",
		"created_by_run_id": archiveWorkerRun, "node_transcripts": []any{},
	}
	tf.setRuns([]map[string]any{run, child})
	tf.cancelAs(archiveWorkerOther, "still_running")

	first := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 3}}, false)
	code, details := archiveRefusal(t, first.Body.String())
	remaining := archiveWorkerWires(t, details, "remaining_workers")
	if first.Code != 409 || code != "archive_worker_stop_failed" || len(remaining) != 1 || remaining[0]["title"] != "Avustajan osa" {
		t.Fatalf("helper child not stopped: %d %s", first.Code, first.Body.String())
	}
	if tf.status(archiveWorkerRun) != "running" || tf.status(archiveWorkerOther) != "running" {
		t.Fatalf("first attempt statuses: helper=%s child=%s", tf.status(archiveWorkerRun), tf.status(archiveWorkerOther))
	}
	retry := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details = archiveRefusal(t, retry.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if retry.Code != 409 || code != "worker_stop_required" || len(workers) != 1 || workers[0]["title"] != "Avustajan osa" || workers[0]["round"] != float64(0) {
		t.Fatalf("retry after helper child stop: %d %s", retry.Code, retry.Body.String())
	}
	tf.cancelAs(archiveWorkerOther, "stop")
	final := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerOther, Round: 0}}, false)
	if final.Code != 200 || !strings.Contains(final.Body.String(), "Avustajan osa") {
		t.Fatalf("final helper child stop: %d %s", final.Code, final.Body.String())
	}
	if tf.status(archiveWorkerRun) != "running" || tf.status(archiveWorkerOther) != "cancelled" {
		t.Fatalf("final statuses: helper=%s child=%s", tf.status(archiveWorkerRun), tf.status(archiveWorkerOther))
	}
	if h.live(c, id) {
		t.Fatal("final helper child archive kept Pi")
	}
}

func TestArchiveLeavesAnIdleHelperBelowAFinishedWorkerAlone(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Valmis juuri")
	tf := newFakeArchiveTaskfleet(t, h.root)
	root := archiveWorkerRunJSON(id, "Kuvien pakkaus", "done")
	helper := map[string]any{
		"run_id": archiveWorkerOther, "kind": "spinoff", "title": "Avustaja", "status": "running",
		"agent_owner": "taskfleet", "source_repo": "/synthetic/project", "source_branch": "main",
		"created_by_run_id": archiveWorkerRun, "node_transcripts": []any{},
		"resident": map[string]any{"name": "avustaja", "round_state": "waiting", "rounds_reported": 1, "worker_running": false},
	}
	tf.setRuns([]map[string]any{root, helper})
	w := h.archiveWorkerAttempt(c, id, nil, nil, false)
	if w.Code != 200 || strings.Contains(w.Body.String(), "stopped_workers") || strings.Contains(tf.calls(), "run cancel") || strings.Contains(tf.calls(), "run interrupt") {
		t.Fatalf("idle helper below finished worker: %d %s calls=%s", w.Code, w.Body.String(), tf.calls())
	}
	if tf.status(archiveWorkerOther) != "running" {
		t.Fatalf("idle helper changed status: %s", tf.status(archiveWorkerOther))
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
}

func TestArchiveStillInterruptsARecordedRoundWhoseWorkerIsRunning(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Keskeytetty kierros")
	tf := newFakeArchiveTaskfleet(t, h.root)
	run := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
	run["resident"] = map[string]any{"name": "kuvien-pakkaus", "round_state": "waiting", "rounds_reported": 1, "worker_running": true}
	tf.setRuns([]map[string]any{run})

	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if refused.Code != 409 || code != "worker_stop_required" || len(workers) != 1 || workers[0]["round"] != float64(1) {
		t.Fatalf("still-running recorded round refusal: %d %s", refused.Code, refused.Body.String())
	}
	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 1}}, false)
	if agreed.Code != 200 {
		t.Fatalf("still-running recorded round archive: %d %s", agreed.Code, agreed.Body.String())
	}
	calls := fakeCalls(tf)
	if !strings.Contains(calls, "run interrupt "+archiveWorkerRun) || strings.Contains(calls, "run cancel") {
		t.Fatalf("still-running helper round was not interrupted again: %s", calls)
	}
}

func TestArchiveOmitsAHelperThatFinishedItsRoundMeanwhile(t *testing.T) {
	for _, behavior := range []string{"between_rounds", "round_reported", "round_reported_gone", "not_active"} {
		t.Run(behavior, func(t *testing.T) {
			h := newHeldHarness(t)
			c, stop := h.daemon()
			defer stop()
			id := h.idleConversation(c, "Ehti valmistua")
			tf := newFakeArchiveTaskfleet(t, h.root)
			run := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
			run["resident"] = map[string]any{"name": "kuvien-pakkaus", "round_state": "working", "rounds_reported": 2, "worker_running": true}
			tf.setRuns([]map[string]any{run})
			tf.interruptAs(archiveWorkerRun, behavior)

			agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 3}}, false)
			if agreed.Code != 200 || strings.Contains(agreed.Body.String(), "stopped_workers") {
				t.Fatalf("helper finished meanwhile: %d %s", agreed.Code, agreed.Body.String())
			}
			if !strings.Contains(fakeCalls(tf), "run interrupt "+archiveWorkerRun) {
				t.Fatalf("finished helper was not left alone: %s", fakeCalls(tf))
			}
		})
	}
}

func TestArchiveAcceptsAnInterruptedRoundWhoseWorkerExitWasNotRecorded(t *testing.T) {
	previous := archiveWorkerInterruptTimeout
	archiveWorkerInterruptTimeout = 300 * time.Millisecond
	defer func() { archiveWorkerInterruptTimeout = previous }()
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Kadonnut työläinen")
	tf := newFakeArchiveTaskfleet(t, h.root)
	run := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
	run["resident"] = map[string]any{"name": "kuvien-pakkaus", "round_state": "working", "rounds_reported": 2, "worker_running": true}
	tf.setRuns([]map[string]any{run})
	tf.interruptAs(archiveWorkerRun, "gone_told_missing")

	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 3}}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"stopped_workers"`) {
		t.Fatalf("gone worker interrupt: %d %s", agreed.Code, agreed.Body.String())
	}
}

func TestArchiveReportsAStructuredInterruptRecordedAsStopped(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Rakenteinen työläinen")
	tf := newFakeArchiveTaskfleet(t, h.root)
	run := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
	run["resident"] = map[string]any{"name": "kuvien-pakkaus", "round_state": "working", "rounds_reported": 2, "worker_running": true}
	tf.setRuns([]map[string]any{run})
	tf.interruptAs(archiveWorkerRun, "interrupt_recorded")

	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 3}}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"stopped_workers"`) || !strings.Contains(agreed.Body.String(), `"round":3`) {
		t.Fatalf("structured interrupt: %d %s", agreed.Code, agreed.Body.String())
	}
}

func TestArchiveInterruptFailureNamesTheHelperRound(t *testing.T) {
	previous := archiveWorkerInterruptTimeout
	archiveWorkerInterruptTimeout = 300 * time.Millisecond
	defer func() { archiveWorkerInterruptTimeout = previous }()
	for _, behavior := range []string{"fail", "still_running", "round_reported_running"} {
		t.Run(behavior, func(t *testing.T) {
			h := newHeldHarness(t)
			c, stop := h.daemon()
			defer stop()
			id := h.idleConversation(c, "Estä kierros")
			tf := newFakeArchiveTaskfleet(t, h.root)
			run := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
			run["resident"] = map[string]any{"name": "kuvien-pakkaus", "round_state": "working", "rounds_reported": 2, "worker_running": true}
			tf.setRuns([]map[string]any{run})
			tf.interruptAs(archiveWorkerRun, behavior)
			w := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 3}}, false)
			code, details := archiveRefusal(t, w.Body.String())
			remaining := archiveWorkerWires(t, details, "remaining_workers")
			if w.Code != 409 || code != "archive_worker_stop_failed" || len(remaining) != 1 || remaining[0]["title"] != "Kuvien pakkaus" || remaining[0]["round"] != float64(3) {
				t.Fatalf("helper interrupt failure: %d %s", w.Code, w.Body.String())
			}
			if !h.live(c, id) {
				t.Fatal("failed helper interrupt stopped Pi")
			}
		})
	}
}

func TestArchiveNeverStopsFinishedOrForeignKeyWorker(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Toisen worker")
	tf := newFakeArchiveTaskfleet(t, h.root)
	// A finished run and another conversation's live run are never named or touched.
	done := archiveWorkerRunJSON(id, "Valmis", "done")
	other := archiveWorkerRunJSON(archiveOtherConv, "Toisen työ", "running")
	other["run_id"] = archiveWorkerOther
	tf.setRuns([]map[string]any{done, other})
	w := h.archiveWorkerAttempt(c, id, nil, nil, false)
	if w.Code != 200 || strings.Contains(w.Body.String(), "stopped_workers") {
		t.Fatalf("finished/foreign archive: %d %s", w.Code, w.Body.String())
	}
	if strings.Contains(tf.calls(), "run cancel") {
		t.Fatalf("finished or foreign worker was cancelled: %s", tf.calls())
	}

	// A readable takeover record that gives the run to another conversation
	// wins over the creator fallback.
	h2 := newHeldHarness(t)
	c2, stop2 := h2.daemon()
	defer stop2()
	id2 := h2.idleConversation(c2, "Toisen omistama")
	tf2 := newFakeArchiveTaskfleet(t, h2.root)
	tf2.setRuns([]map[string]any{archiveWorkerRunJSON(id2, "Oma luomus", "running")})
	owners := fmt.Sprintf(`{"schema_version":1,"runs":{%q:{"conversation":"pi:%s","at":"2026-12-24T10:00:00Z"}}}`, archiveWorkerRun, archiveOtherConv)
	if err := os.MkdirAll(filepath.Join(h2.root, ".config", "open-habitat"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(runOwnersPath(h2.root), []byte(owners), 0600); err != nil {
		t.Fatal(err)
	}
	w = h2.archiveWorkerAttempt(c2, id2, nil, nil, false)
	if w.Code != 200 || strings.Contains(tf2.calls(), "run cancel") {
		t.Fatalf("taken-over run was stopped: %d %s calls=%s", w.Code, w.Body.String(), tf2.calls())
	}
}

func TestArchiveFinishedWorkerWhileQuestionOpenIsNotAnError(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Valmistuu kesken")
	tf := newFakeArchiveTaskfleet(t, h.root)
	tf.setRuns([]map[string]any{archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")})
	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	if refused.Code != 409 {
		t.Fatalf("expected question: %d %s", refused.Code, refused.Body.String())
	}
	tf.cancelAs(archiveWorkerRun, "already_terminal")
	w := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, false)
	if w.Code != 200 || strings.Contains(w.Body.String(), "stopped_workers") {
		t.Fatalf("finished-worker archive: %d %s", w.Code, w.Body.String())
	}
}

func TestArchiveNamesAHandedOverWorkerWithoutSuccessorAndDoesNotFailItsCancel(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Luovutettu työ")
	tf := newFakeArchiveTaskfleet(t, h.root)
	handed := archiveWorkerRunJSON(id, "Kuvien pakkaus", "handed-over")
	tf.setRuns([]map[string]any{handed})
	tf.cancelAs(archiveWorkerRun, "already_terminal")

	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if refused.Code != 409 || code != "worker_stop_required" || len(workers) != 1 || workers[0]["title"] != "Kuvien pakkaus" || workers[0]["run_id"] != archiveWorkerRun {
		t.Fatalf("unagreed handed-over archive: %d %s", refused.Code, refused.Body.String())
	}
	if strings.Contains(tf.calls(), "run cancel") {
		t.Fatalf("refused handed-over archive cancelled the worker: %s", tf.calls())
	}
	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, false)
	if agreed.Code != 200 || strings.Contains(agreed.Body.String(), "remaining_workers") {
		t.Fatalf("agreed handed-over archive: %d %s", agreed.Code, agreed.Body.String())
	}
	if !strings.Contains(tf.calls(), "run cancel "+archiveWorkerRun) {
		t.Fatalf("handed-over worker was not attempted to be cancelled: %s", tf.calls())
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}

	// A handed-over worker whose successor continues the job is not unfinished
	// itself, so it is neither named nor cancelled.
	h2 := newHeldHarness(t)
	c2, stop2 := h2.daemon()
	defer stop2()
	id2 := h2.idleConversation(c2, "Jatkettu työ")
	tf2 := newFakeArchiveTaskfleet(t, h2.root)
	continued := archiveWorkerRunJSON(id2, "Kuvien pakkaus", "handed-over")
	continued["successor_run_id"] = archiveWorkerOther
	tf2.setRuns([]map[string]any{continued})
	w := h2.archiveWorkerAttempt(c2, id2, nil, nil, false)
	if w.Code != 200 || strings.Contains(tf2.calls(), "run cancel") {
		t.Fatalf("continued handed-over archive: %d %s calls=%s", w.Code, w.Body.String(), tf2.calls())
	}
}

func TestArchiveRefusesUnreadableWorkerStateWithSkipWayPast(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Tila hukassa")
	tf := newFakeArchiveTaskfleet(t, h.root)
	// Installed Taskfleet whose run list cannot be read.
	if err := os.Remove(filepath.Join(tf.dir, "list.json")); err != nil {
		t.Fatal(err)
	}
	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, _ := archiveRefusal(t, refused.Body.String())
	if refused.Code != 409 || code != "worker_state_unknown" {
		t.Fatalf("unreadable state archive: %d %s", refused.Code, refused.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("unreadable worker state stopped Pi")
	}
	skipped := h.archiveWorkerAttempt(c, id, nil, nil, true)
	if skipped.Code != 200 || !strings.Contains(skipped.Body.String(), `"workers_skipped":true`) {
		t.Fatalf("skip workers archive: %d %s", skipped.Code, skipped.Body.String())
	}
	if strings.Contains(tf.calls(), "run cancel") {
		t.Fatalf("skip workers still cancelled: %s", tf.calls())
	}

	// An unreadable takeover record refuses and is never replaced by creator fallback.
	h2 := newHeldHarness(t)
	c2, stop2 := h2.daemon()
	defer stop2()
	id2 := h2.idleConversation(c2, "Omistus hukassa")
	tf2 := newFakeArchiveTaskfleet(t, h2.root)
	tf2.setRuns([]map[string]any{archiveWorkerRunJSON(id2, "Oma luomus", "running")})
	dir := filepath.Join(h2.root, ".config", "open-habitat")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(runOwnersPath(h2.root), []byte("{broken"), 0600); err != nil {
		t.Fatal(err)
	}
	refused = h2.archiveWorkerAttempt(c2, id2, nil, nil, false)
	code, _ = archiveRefusal(t, refused.Body.String())
	if refused.Code != 409 || code != "worker_state_unknown" || strings.Contains(tf2.calls(), "run cancel") {
		t.Fatalf("unreadable owners archive: %d %s calls=%s", refused.Code, refused.Body.String(), tf2.calls())
	}
	skipped = h2.archiveWorkerAttempt(c2, id2, nil, nil, true)
	if skipped.Code != 200 || strings.Contains(tf2.calls(), "run cancel") {
		t.Fatalf("skip after unreadable owners: %d %s calls=%s", skipped.Code, skipped.Body.String(), tf2.calls())
	}
}

func TestArchiveWorkerStateUnknownNamesSharingInTheSameQuestion(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Tuntematon tila ja jakaminen")
	now := time.Now().UTC().Format(time.RFC3339Nano)
	record := emptyMembership()
	record.Generation = 1
	record.Conversations["pi:"+id] = &membershipSettings{
		Cwd: filepath.Join(h.root, "src", "project"),
		Members: []memberRecord{{
			Subject: "github:1001", DisplayName: "Example Participant", Role: roleParticipant,
			State: stateInvited, Generation: 1, InvitedAt: now, UpdatedAt: now,
		}},
	}
	if err := saveMembership(h.root, record); err != nil {
		t.Fatal(err)
	}
	tf := newFakeArchiveTaskfleet(t, h.root)
	if err := os.Remove(filepath.Join(tf.dir, "list.json")); err != nil {
		t.Fatal(err)
	}
	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	participants := archiveWorkerWires(t, details, "participants")
	if refused.Code != 409 || code != "worker_state_unknown" || len(participants) != 1 || participants[0]["subject"] != "github:1001" ||
		!sortedStringContains(archiveProcessIDs(details, "processes"), "proc_1a2b") {
		t.Fatalf("unreadable worker state with processes and sharing: %d %s", refused.Code, refused.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("unreadable worker state stopped Pi")
	}
	// Skipping the worker stop without the process or sharing agreement asks
	// again about what is still running, not as a surprise second confirmation.
	still := h.archiveAllAttempt(c, id, nil, nil, nil, true)
	code, details = archiveRefusal(t, still.Body.String())
	if still.Code != 409 || code != "process_stop_required" || !sortedStringContains(archiveProcessIDs(details, "processes"), "proc_1a2b") ||
		len(archiveWorkerWires(t, details, "participants")) != 1 {
		t.Fatalf("skip without process agreement: %d %s", still.Code, still.Body.String())
	}
	agreed := h.archiveAllAttempt(c, id, []archiveProcessStop{{ID: "proc_1a2b", Token: "pt_1"}}, nil, []string{"github:1001"}, true)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"sharing_ended"`) ||
		!strings.Contains(agreed.Body.String(), `"workers_skipped":true`) || !strings.Contains(agreed.Body.String(), `"stopped_processes"`) {
		t.Fatalf("skip with process and sharing agreement: %d %s", agreed.Code, agreed.Body.String())
	}
	if h.live(c, id) {
		t.Fatal("archive kept Pi")
	}
}

func TestArchiveCancelsAWorkerTogetherWithItsChildren(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Fan-out")
	tf := newFakeArchiveTaskfleet(t, h.root)
	driver := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
	child := map[string]any{
		"run_id": archiveWorkerOther, "kind": "spinoff", "title": "Osa 1", "status": "running",
		"agent_owner": "taskfleet", "source_repo": "/synthetic/project", "source_branch": "main",
		"created_by_run_id": archiveWorkerRun, "node_transcripts": []any{},
	}
	tf.setRuns([]map[string]any{driver, child})

	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if refused.Code != 409 || code != "worker_stop_required" || len(workers) != 1 || workers[0]["title"] != "Kuvien pakkaus" || workers[0]["started_workers"] != float64(1) {
		t.Fatalf("driver question: %d %s", refused.Code, refused.Body.String())
	}
	if strings.Contains(tf.calls(), "run cancel") {
		t.Fatalf("refused archive cancelled the worker: %s", tf.calls())
	}
	if !h.live(c, id) {
		t.Fatal("refused archive stopped Pi")
	}

	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"stopped_workers"`) || !strings.Contains(agreed.Body.String(), "Osa 1") {
		t.Fatalf("agreed tree archive: %d %s", agreed.Code, agreed.Body.String())
	}
	calls := fakeCalls(tf)
	if !strings.Contains(calls, "run cancel "+archiveWorkerRun+" --with-children") || tf.status(archiveWorkerRun) != "cancelled" || tf.status(archiveWorkerOther) != "cancelled" {
		t.Fatalf("tree was not cancelled through its root: calls=%s root=%s child=%s", calls, tf.status(archiveWorkerRun), tf.status(archiveWorkerOther))
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
}

func TestArchiveNamesTheChildThatDidNotStop(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Fan-out kesken")
	tf := newFakeArchiveTaskfleet(t, h.root)
	driver := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
	child := map[string]any{
		"run_id": archiveWorkerOther, "kind": "spinoff", "title": "Osa 1", "status": "running",
		"agent_owner": "taskfleet", "source_repo": "/synthetic/project", "source_branch": "main",
		"created_by_run_id": archiveWorkerRun, "node_transcripts": []any{},
	}
	tf.setRuns([]map[string]any{driver, child})
	tf.cancelAs(archiveWorkerRun, "child_not_stopped")
	w := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, false)
	code, details := archiveRefusal(t, w.Body.String())
	remaining := archiveWorkerWires(t, details, "remaining_workers")
	if w.Code != 409 || code != "archive_worker_stop_failed" || len(remaining) != 1 || remaining[0]["title"] != "Osa 1" || remaining[0]["run_id"] != archiveWorkerOther {
		t.Fatalf("child not stopped: %d %s", w.Code, w.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("failed tree stop stopped Pi")
	}
	// The root is now stopped with a dead supervisor, but its live child is
	// still running. A retry names the child itself, not the stopped root.
	retry := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details = archiveRefusal(t, retry.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if retry.Code != 409 || code != "worker_stop_required" || len(workers) != 1 || workers[0]["title"] != "Osa 1" || workers[0]["run_id"] != archiveWorkerOther || workers[0]["round"] != float64(0) {
		t.Fatalf("retry after partial tree stop: %d %s", retry.Code, retry.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("retry refusal stopped Pi")
	}
	final := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerOther, Round: 0}}, false)
	if final.Code != 200 || !strings.Contains(final.Body.String(), "Osa 1") || tf.status(archiveWorkerRun) != "cancelled" || tf.status(archiveWorkerOther) != "cancelled" {
		t.Fatalf("final tree stop: %d %s root=%s child=%s", final.Code, final.Body.String(), tf.status(archiveWorkerRun), tf.status(archiveWorkerOther))
	}
	if h.live(c, id) {
		t.Fatal("final tree archive kept Pi")
	}
}

func TestArchiveListsAnOwnedChildOnceAndStopsItThroughItsParent(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Omistettu puu")
	tf := newFakeArchiveTaskfleet(t, h.root)
	root := archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")
	child := map[string]any{
		"run_id": archiveWorkerOther, "kind": "spinoff", "title": "Osa 1", "status": "running",
		"agent_owner": "taskfleet", "source_repo": "/synthetic/project", "source_branch": "main",
		"created_by_session": map[string]string{"harness": "pi", "session_id": id},
		"parent_run_id":      archiveWorkerRun, "node_transcripts": []any{},
	}
	tf.setRuns([]map[string]any{root, child})
	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if refused.Code != 409 || code != "worker_stop_required" || len(workers) != 2 {
		t.Fatalf("owned tree question: %d %s", refused.Code, refused.Body.String())
	}
	counts := map[string]float64{}
	for _, w := range workers {
		counts[w["run_id"].(string)] = w["started_workers"].(float64)
	}
	if counts[archiveWorkerRun] != 1 || counts[archiveWorkerOther] != 0 {
		t.Fatalf("started counts: %v", counts)
	}
	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}, {RunID: archiveWorkerOther, Round: 0}}, false)
	if agreed.Code != 200 || strings.Count(agreed.Body.String(), `"title":"Osa 1"`) != 1 {
		t.Fatalf("owned tree archive: %d %s", agreed.Code, agreed.Body.String())
	}
	calls := fakeCalls(tf)
	if strings.Count(calls, "run cancel "+archiveWorkerRun+" --with-children") != 1 || strings.Contains(calls, "run cancel "+archiveWorkerOther) {
		t.Fatalf("owned child was cancelled twice: %s", calls)
	}
	if tf.status(archiveWorkerRun) != "cancelled" || tf.status(archiveWorkerOther) != "cancelled" {
		t.Fatalf("owned tree statuses: root=%s child=%s", tf.status(archiveWorkerRun), tf.status(archiveWorkerOther))
	}
}

func TestArchiveWorkerStopFailureNamesWhatStoppedAndRemains(t *testing.T) {
	previous := archiveWorkerCancelTimeout
	archiveWorkerCancelTimeout = 300 * time.Millisecond
	defer func() { archiveWorkerCancelTimeout = previous }()
	for _, behavior := range []string{"fail", "still_running"} {
		t.Run(behavior, func(t *testing.T) {
			h := newHeldHarness(t)
			c, stop := h.daemon()
			defer stop()
			id := h.idleConversation(c, "Estä pysäytys")
			tf := newFakeArchiveTaskfleet(t, h.root)
			tf.setRuns([]map[string]any{archiveWorkerRunJSON(id, "Kuvien pakkaus", "running")})
			tf.cancelAs(archiveWorkerRun, behavior)
			w := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: archiveWorkerRun, Round: 0}}, false)
			code, details := archiveRefusal(t, w.Body.String())
			remaining := archiveWorkerWires(t, details, "remaining_workers")
			if w.Code != 409 || code != "archive_worker_stop_failed" || len(remaining) != 1 || remaining[0]["title"] != "Kuvien pakkaus" {
				t.Fatalf("worker stop failure: %d %s", w.Code, w.Body.String())
			}
			if !h.live(c, id) {
				t.Fatal("failed worker stop stopped Pi")
			}
		})
	}
}

func TestPlainArchiveUsesCachedTaskfleetWithoutAListing(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Tavallinen arkisto")
	tf := newFakeArchiveTaskfleet(t, h.root)
	if _, ok := c.facts.taskfleet.list(context.Background(), h.root); !ok {
		t.Fatal("warm taskfleet cache")
	}
	before := strings.Count(tf.calls(), "run list")
	started := time.Now()
	w := h.archiveWorkerAttempt(c, id, nil, nil, false)
	elapsed := time.Since(started)
	if w.Code != 200 {
		t.Fatalf("plain archive with cached Taskfleet: %d %s", w.Code, w.Body.String())
	}
	if after := strings.Count(tf.calls(), "run list"); after != before {
		t.Fatalf("plain archive waited for a Taskfleet listing: calls %q", tf.calls())
	}
	t.Logf("plain archive with cached Taskfleet and no workers took %s", elapsed)
	if elapsed > 500*time.Millisecond {
		t.Fatalf("plain archive with cached Taskfleet took %s", elapsed)
	}
}

func TestPlainArchiveLatencyMeasurements(t *testing.T) {
	measure := func(t *testing.T, withTaskfleet bool) time.Duration {
		h := newHeldHarness(t)
		c, stop := h.daemon()
		defer stop()
		id := h.idleConversation(c, "Mittaus")
		if withTaskfleet {
			tf := newFakeArchiveTaskfleet(t, h.root)
			if _, ok := c.facts.taskfleet.list(context.Background(), h.root); !ok {
				t.Fatal("warm taskfleet cache")
			}
			before := strings.Count(tf.calls(), "run list")
			started := time.Now()
			w := h.archiveWorkerAttempt(c, id, nil, nil, false)
			elapsed := time.Since(started)
			if w.Code != 200 || strings.Count(tf.calls(), "run list") != before {
				t.Fatalf("cached Taskfleet archive failed or listed: %d %s %q", w.Code, w.Body.String(), tf.calls())
			}
			return elapsed
		}
		started := time.Now()
		w := h.archiveWorkerAttempt(c, id, nil, nil, false)
		elapsed := time.Since(started)
		if w.Code != 200 {
			t.Fatalf("plain archive: %d %s", w.Code, w.Body.String())
		}
		return elapsed
	}
	for i := 0; i < 5; i++ {
		t.Run(fmt.Sprintf("without Taskfleet %d", i), func(t *testing.T) {
			t.Logf("without Taskfleet: %s", measure(t, false))
		})
		t.Run(fmt.Sprintf("cached empty Taskfleet %d", i), func(t *testing.T) {
			t.Logf("cached empty Taskfleet: %s", measure(t, true))
		})
	}
}

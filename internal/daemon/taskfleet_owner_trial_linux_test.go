//go:build linux

package daemon

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json/v2"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

const (
	trialRoute   = "tfpi_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
	trialRun     = "01arz3ndektsv4rrffq69g5fav"
	trialEpoch   = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa"
	trialSession = "bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb"
	trialAction  = "cccccccc-1111-4111-8111-cccccccccccc"
)

func TestTaskfleetOwnerTrial(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("native daemon is not root")
	}
	home := t.TempDir()
	checkout := filepath.Join(home, "src", "example")
	for _, dir := range []string{checkout, filepath.Join(home, ".pi", "agent")} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	uid := os.Geteuid()
	cfg := transport.Config{Home: home, UID: uid, Provider: "github", Subject: "example-owner"}
	c := &ConversationController{cfg: cfg, home: home, discover: Discover, trusted: func(r *http.Request) bool { return r.Header.Get("Fixture-Owner") == "yes" }}
	observation := Discover(cfg)
	if len(observation.Entries) != 1 {
		t.Fatalf("discover: %+v", observation)
	}
	workspace := workspaceIDOf(cfg, observation.Entries[0])
	p := taskfleetOwnerPolicy{1, "amd64", "chat", "/opt/example/pi", strings.Repeat("a", 64), "fixture", "local"}
	binary := filepath.Join(home, "guard")
	cli := taskfleetOwnerCLI{binary, home, uid}
	policy := func() (taskfleetOwnerPolicy, error) { return p, nil }
	guard := func() (string, error) { return binary, nil }
	write := func(name string, data []byte) {
		t.Helper()
		if err := os.WriteFile(filepath.Join(home, name), data, 0600); err != nil {
			t.Fatal(err)
		}
	}
	fixture := func(name string, v any) {
		t.Helper()
		b, err := json.Marshal(map[string]any{"schema_version": 1, "data": v, "warnings": []string{}})
		if err != nil {
			t.Fatal(err)
		}
		write(name, b)
	}
	write("guard", []byte(`#!/usr/bin/python3
import datetime, json, os, pathlib, sys
home = pathlib.Path(os.environ['HOME'])
assert sys.argv[1] == 'run' and sys.argv[-1] == '--json'
verb = sys.argv[2]
args = sys.argv[3:-1]
with (home/'called').open('a') as log: print(verb, file=log)
if verb == 'create':
    record = json.loads((home/'.config/open-habitat/taskfleet-owner-routes/tfpi_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.json').read_text())
    assert args[:2] == ['--kind=conversation', '--interactive'] and len(args) == 7
    create = record['create']
    assert args[2] == '--profile=' + create['launch']['profile']
    assert args[3] == '--title=' + create['title']
    assert args[4] == '--idempotency-key=' + create['key']
    assert json.loads(args[5].split('=', 1)[1]) == create['launch']
    checkout = record['checkout']
    start = datetime.datetime.fromtimestamp(checkout['birth_seconds'], datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S')
    fraction = ('.%09d' % checkout['birth_nanos']).rstrip('0').rstrip('.')
    assert json.loads(args[6].split('=', 1)[1]) == {'cwd': checkout['path'], 'dev': checkout['device'], 'ino': checkout['inode'], 'created': start + fraction + 'Z'}
    assert os.getcwd() == checkout['path']
    prev = home/'same-create'
    current = json.dumps(args)
    if not prev.exists():
        prev.write_text(current)
        sys.exit(2) # Publication acknowledgement lost.
    assert prev.read_text() == current
    print(json.dumps({'schema_version':1,'error':{'code':'conversation_reserved','message':'private', 'details':{'phase':'reserved','run_id':json.loads((home/'create.json').read_text())['data']['run_id']}}}), file=sys.stderr)
    sys.exit(1)
if verb == 'message':
    assert len(args) == 5 and '--origin=person' in args
    body = pathlib.Path(next(a.split('=', 1)[1] for a in args if a.startswith('--body-file=')))
    assert body.stat().st_mode & 0o777 == 0o600 and body.read_text() == '/literal input'
    verb = 'receipt'
if verb == 'reply':
    assert '--origin=person' in args and sys.stdin.read() == 'false'
    verb = 'reply-receipt'
if verb in ['interrupt','cancel']:
    prior = home/(verb+'-argv')
    assert not prior.exists(), 'reconciliation replayed a write'
    prior.write_text(json.dumps(args))
if verb == 'reattach':
    assert len(args) == 3 and args[1].startswith('--target=') and args[2].startswith('--idempotency-key=')
if verb == 'conversation-operation':
    route = json.loads((home/'.config/open-habitat/taskfleet-owner-routes/tfpi_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.json').read_text())
    flags = dict(s.split('=', 1) for s in args[2:])
    key = flags['--idempotency-key']
    op = next(route[name] for name in ['operation', 'displaced_input', 'displaced_send', 'displaced_stop', 'displaced_recovery'] if name in route and route[name]['key'] == key)
    assert op['verb'] == args[1] and json.loads(flags['--target']) == op['target'] and route['run_id'] == args[0]
    assert flags.get('--dialog-id') == op.get('dialog')
    assert not op.get('payload')
    verb = 'lookup-' + key
sys.stdout.write((home/(verb+'.json')).read_text())
`))
	if err := os.Chmod(binary, 0700); err != nil {
		t.Fatal(err)
	}
	call := func(method, path, body string, contract, owner bool) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, "http://unix"+taskfleetOwnerBase+path, strings.NewReader(body))
		r.RequestURI = r.URL.RequestURI()
		if owner {
			r.Header.Set("Fixture-Owner", "yes")
		}
		r.Header.Set("X-Agent-Host-Owner-Trial", "1")
		w := httptest.NewRecorder()
		installer := policy
		if !contract {
			installer = func() (taskfleetOwnerPolicy, error) { return taskfleetOwnerPolicy{}, errTaskfleetOwnerUnavailable }
		}
		c.taskfleetOwnerRequest(w, r, installer, guard)
		return w
	}
	expect := func(w *httptest.ResponseRecorder, status int, contains string) {
		t.Helper()
		if w.Code != status || !strings.Contains(w.Body.String(), contains) {
			t.Fatalf("got %d %s, want %d %q", w.Code, w.Body.String(), status, contains)
		}
	}
	create := `{"id":"` + trialRoute + `","workspace_id":"` + workspace + `"}`
	expect(call("GET", "", "", true, true), 200, `"pi":"unavailable"`)
	expect(call("POST", "", create, true, true), 404, "resource_not_found")
	if err := savePreferences(home, accountPreferences{Engine: "codemirror6", Experimental: map[string]bool{taskfleetOwnerExperiment: true}}); err != nil {
		t.Fatal(err)
	}
	expect(call("POST", "", create, false, true), 404, "resource_not_found")
	if _, err := os.Stat(filepath.Join(home, "called")); !os.IsNotExist(err) {
		t.Fatal("off or unqualified request invoked guard")
	}
	tuple, err := p.expectedLaunch(home, uid)
	if err != nil {
		t.Fatal(err)
	}
	var st unix.Stat_t
	if err := unix.Stat(tuple.NativeStorePath, &st); err != nil {
		t.Fatal(err)
	}
	pi, relative := "pi", ".pi/agent"
	uid32 := uint32(uid)
	preview := taskfleetCapabilities{
		Schema: 1, Profile: p.Profile, Harness: &pi, NativeSignIn: "present", Interactive: true, ConversationPolicy: "manual_only", ExpectedLaunchSupported: true, ExpectedLaunch: tuple,
		Probe: &taskfleetSignInProbe{Qualification: "qualified", Store: &taskfleetNativeStore{Kind: "pi_agent_dir", UID: &uid32, RelativePath: &relative,
			ID: "fs-v1:" + strconv.FormatUint(uint64(st.Dev), 10) + ":" + strconv.FormatUint(st.Ino, 10)}},
	}
	fixture("capabilities.json", preview)
	expect(call("GET", "", "", true, true), 200, `"pi":"unavailable"`)
	expect(call("POST", "", create, true, true), 404, "resource_not_found")
	v2 := 2
	preview.ConversationVersion = &v2
	fixture("capabilities.json", preview)
	expect(call("GET", "", "", true, true), 200, `"pi":"available"`)
	fixtureProvider := p.Provider
	p.Provider = "openai-codex"
	signIn := preview
	signIn.NativeSignIn = "required"
	signIn.ExpectedLaunch = p.taskfleetOwnerLaunchTuple(home)
	c.status = func(context.Context) string { return "missing" }
	fixture("capabilities.json", signIn)
	expect(call("GET", "", "", true, true), 200, `"pi":"chatgpt_sign_in_required"`)
	otherStore := *signIn.Probe.Store
	otherStore.ID = "fs-v1:1:2"
	signIn.Probe = &taskfleetSignInProbe{Qualification: "qualified", Store: &otherStore}
	fixture("capabilities.json", signIn)
	expect(call("GET", "", "", true, true), 200, `"pi":"unavailable"`)
	p.Provider = fixtureProvider
	fixture("capabilities.json", preview)
	fixture("create.json", map[string]any{"run_id": trialRun, "dir": "/unused", "kind": "conversation", "lifecycle": "interactive", "transport": "structured", "node_id": "n-0001", "phase": "published", "idempotent_replay": true, "conversation_contract_version": 2, "startup": taskfleetOwnerStartup{Phase: "published"}})
	expect(call("POST", "", create, true, true), 404, "resource_not_found")
	expect(call("GET", "/"+trialRoute+"/open", "", true, true), 200, `"retry_create":true`)
	scope := taskfleetOwnerScope{controller: c, current: func(context.Context) bool { return true }, policy: policy}
	var binding taskfleetOwnerNativeCheckout
	if err := scope.start(t.Context(), trialRoute, workspace, p, cli); err != nil {
		t.Fatal(err)
	}
	if err := scope.withRoute(t.Context(), trialRoute, false, func(d *os.File, r *taskfleetOwnerRoute) error {
		binding = r.Checkout.native()
		if r.Run != "" || r.Reserved != trialRun || !r.CreateBlocked || r.Create.Key == "" {
			t.Fatalf("reservation not retained: %+v", r)
		}
		if _, err := readTaskfleetOwnerRoute(d, r.ID, "different-subject", r.UID); err == nil {
			t.Fatal("different subject opened route")
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	h := sha256.Sum256([]byte(filepath.Join(home, ".taskfleet", "formats", "5")))
	var target taskfleetOwnerTarget
	target.Epoch.Home, target.Epoch.Run, target.Epoch.Node, target.Epoch.Generation = hex.EncodeToString(h[:]), trialRun, "n-0001", trialEpoch
	const dialogID = "dddddddd-2222-4222-8222-dddddddddddd"
	deadline := time.Now().Add(2 * time.Minute)
	supervisor := "alive"
	putView := func(phase, status string, ready *bool, revision uint64) {
		t.Helper()
		target.Revision = revision
		falseValue := false
		if ready == nil {
			ready = &falseValue
		}
		startup := &taskfleetOwnerStartup{Phase: "active"}
		recovery := &taskfleetOwnerRecovery{Kind: "same_live_invocation"}
		if *ready {
			startup.Phase = "ready"
		}
		if phase == "ended" {
			reason := "conversation_ended"
			startup.Phase, startup.Reason, recovery.Kind = "retired", &reason, "retired"
		}
		caps := taskfleetOwnerRunCapabilities{Schema: 1, Profile: p.Profile, SignIn: "present", Policy: "permitted", Launch: tuple, Target: target, State: taskfleetOwnerState{Phase: phase}, Ready: ready, Version: &v2, Startup: startup, Recovery: recovery}
		if phase == "busy" {
			caps.Features.Questions = true
			caps.State.Instruction = trialAction
			turn := "synthetic-turn"
			caps.State.Turn = &turn
			caps.State.Dialog = &struct {
				ID       string    `json:"request"`
				Deadline time.Time `json:"expires_at"`
			}{dialogID, deadline}
		}
		if revision == 18 {
			outcome := "completed"
			caps.LastOutcome = &outcome
		}
		fixture("show.json", map[string]any{"run_id": trialRun, "kind": "conversation", "harness": "pi", "lifecycle": "interactive", "transport": "structured", "status": status,
			"transport_lost": false, "reconnect_unverified": false, "supervisor": map[string]any{"state": supervisor}, "capabilities": caps})
		fixture("conversation.json", map[string]any{"schema_version": 1, "run_id": trialRun, "role": "interactive", "status": status,
			"history": "available", "session_id": trialSession, "cursor": map[string]any{"seq": revision, "attempt": 0, "generation": trialEpoch},
			"conversation_contract_version": 2, "checkout": binding, "conversation": taskfleetOwnerWindowProof{&target, ready, startup, recovery},
			"entries": []any{map[string]any{"id": "example", "role": "assistant", "content": []any{map[string]string{"kind": "text", "text": "Synthetic reply"}}}}})
	}
	read := func() *httptest.ResponseRecorder { return call("GET", "/"+trialRoute+"/open", "", true, true) }
	expect(read(), 200, `"state":"unavailable"`)
	if strings.Contains(read().Body.String(), `"retry_create"`) {
		t.Fatal("an unpublished reservation offered another create")
	}
	// The operator publishes the exact original run. No browser write is
	// involved in opening it again, and idle alone is still insufficient.
	putView("idle", "running", nil, 12)
	expect(read(), 200, `"state":"unavailable"`)
	if err := scope.withRoute(t.Context(), trialRoute, false, func(_ *os.File, r *taskfleetOwnerRoute) error {
		if r.Run != trialRun || r.Reserved != "" {
			t.Fatalf("operator publication was not retained: %+v", r)
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	staleToken := target.token()
	ctx, cancel := context.WithTimeout(t.Context(), 250*time.Millisecond)
	defer cancel()
	if err := scope.awaitTaskfleetOwner(ctx, trialRoute, cli); err == nil {
		t.Fatal("idle alone qualified readiness")
	}
	yes := true
	putView("idle", "running", &yes, 13)
	if err := scope.awaitTaskfleetOwner(t.Context(), trialRoute, cli); err != nil {
		t.Fatal(err)
	}
	expect(read(), 200, `"state":"ready"`)
	if body := read().Body.String(); strings.Contains(body, trialRun) || strings.Contains(body, trialSession) || strings.Contains(body, home) {
		t.Fatalf("private identifiers in view: %s", body)
	}
	expect(call("GET", "/"+trialRoute+"/open", "", true, false), 403, "cross_user_denied")
	expect(call("GET", "/"+trialRun+"/open", "", true, true), 404, "resource_not_found")
	expect(call("GET", "/"+trialSession+"/open", "", true, true), 404, "resource_not_found")
	expect(call("POST", "/"+trialRoute+"/processes", `{}`, true, true), 404, "resource_not_found")
	fixture("receipt.json", map[string]any{"run_id": trialRun, "node": "n-0001", "attempt": 0, "generation": trialEpoch,
		"request_id": trialSession, "message_id": trialSession, "target": map[string]any{"kind": "conversation_prompt", "revision": 13},
		"delivery": "accepted", "queued_at": time.Now(), "read_or_acted": "unconfirmed"})
	writeAction := func(verb, key, revision, extra string) *httptest.ResponseRecorder {
		return call("POST", "/"+trialRoute+"/"+verb, `{"id":"`+key+`","target":"`+revision+`"`+extra+`}`, true, true)
	}
	expect(writeAction("send", trialAction, staleToken, `,"text":"/literal input"`), 409, "taskfleet_owner_conflict")
	expect(writeAction("send", trialAction, target.token(), `,"text":"/literal input"`), 200, `"state":"acknowledged"`)
	lookup := func(key string, fields map[string]any) {
		fields["run_id"], fields["conversation_contract_version"] = trialRun, 2
		fixture("lookup-"+key+".json", fields)
	}
	lookup(trialAction, map[string]any{"admission": "accepted", "request_id": trialSession, "settlement": "acknowledged"})
	expect(call("POST", "/"+trialRoute+"/reconcile", `{"id":"`+trialAction+`"}`, true, true), 200, `"state":"acknowledged"`)
	putView("busy", "running", nil, 14)
	expect(writeAction("send", "dddddddd-1111-4111-8111-dddddddddddd", target.token(), `,"text":"/literal input"`), 409, "taskfleet_owner_conflict")
	fixture("dialog.json", map[string]any{"id": dialogID, "node_id": "n-0001", "attempt": 0, "generation": trialEpoch,
		"deadline": deadline, "answer": map[string]string{"kind": "confirm"}, "target": target, "grant_allowed": true,
		"detail": map[string]string{"title": `oh-permission:{"action":"Use the synthetic tool","consequence":"Writes a fixture marker","call":{"area":"fixture","tool":"write","arguments":""}}`, "message": "Fixture question"}})
	fixture("reply-receipt.json", map[string]any{"run_id": trialRun, "node": "n-0001", "attempt": 0, "generation": trialEpoch,
		"request_id": trialSession, "message_id": trialSession, "target": map[string]any{"kind": "conversation_reply", "revision": 14, "dialog": dialogID},
		"delivery": "sent_unconfirmed", "queued_at": time.Now(), "read_or_acted": "unconfirmed"})
	response := read()
	expect(response, 200, "Use the synthetic tool")
	var model taskfleetOwnerView
	if err := json.Unmarshal(response.Body.Bytes(), &model); err != nil || model.Approval == nil {
		t.Fatalf("no approval: %s (%v)", response.Body.String(), err)
	}
	reply := "dddddddd-1111-4111-8111-dddddddddddd"
	expect(writeAction("reply", reply, target.token(), `,"approval":"`+model.Approval.ID+`","allow":false`), 200, `"state":"written_unconfirmed"`)
	if strings.Contains(read().Body.String(), `"approval"`) {
		t.Fatal("answered dialog was reoffered")
	}
	// A lost Send response is not a new dispatch opportunity. A human
	// can still request explicit containment on the fresh native target.
	putView("idle", "running", &yes, 15)
	lookup(trialAction, map[string]any{"admission": "accepted", "request_id": trialSession, "settlement": "completed"})
	expect(read(), 200, `"displaced_send":{"id":"`+trialAction+`","verb":"send","state":"settled"`)
	if err := os.Remove(filepath.Join(home, "receipt.json")); err != nil {
		t.Fatal(err)
	}
	unknown := "abababab-1111-4111-8111-abababababab"
	expect(writeAction("send", unknown, target.token(), `,"text":"/literal input"`), 200, `"state":"unknown"`)
	putView("busy", "running", nil, 16)
	stop := "eeeeeeee-1111-4111-8111-eeeeeeeeeeee"
	fixture("interrupt.json", map[string]any{"run_id": trialRun, "phase": "stopping", "receipt_seq": 17})
	expect(writeAction("stop", stop, target.token(), ""), 200, `"state":"acknowledged"`)
	lookup(stop, map[string]any{"admission": "accepted", "receipt_seq": 17})
	expect(call("POST", "/"+trialRoute+"/reconcile", `{"id":"`+stop+`"}`, true, true), 200, `"state":"acknowledged"`)
	supervisor = "dead"
	putView("stopping", "running", nil, 17)
	expect(read(), 200, `"state":"supervisor_replacement_required"`)
	replace := "abacabad-1111-4111-8111-abacabadabad"
	fixture("reattach.json", map[string]any{"conversation_contract_version": 2, "run_id": trialRun, "admission": "accepted", "receipt_seq": 18, "settlement": "same_invocation_verified"})
	expect(writeAction("replace-supervisor", replace, target.token(), ""), 200, `"state":"settled"`)
	supervisor = "alive"
	putView("idle", "running", &yes, 19)
	expect(read(), 200, `"displaced_stop":{"id":"`+stop+`"`)
	lookup(unknown, map[string]any{"admission": "accepted", "request_id": trialSession, "settlement": "interrupted"})
	expect(read(), 200, `"displaced_input":{"id":"`+unknown+`"`)
	expect(call("POST", "/"+trialRoute+"/reconcile", `{"id":"`+unknown+`"}`, true, true), 200, `"state":"settled"`)
	lookup(stop, map[string]any{"admission": "accepted", "receipt_seq": 17, "settlement": "interrupted"})
	expect(call("POST", "/"+trialRoute+"/reconcile", `{"id":"`+stop+`"}`, true, true), 200, `"state":"settled"`)
	// If another supervisor boot cannot be confirmed, that operation must
	// not prevent the owner from containing the original invocation.
	if err := scope.withRoute(t.Context(), trialRoute, false, func(d *os.File, r *taskfleetOwnerRoute) error {
		r.Operation.State, r.Operation.Settlement = "operator_required", ""
		return saveTaskfleetOwnerRoute(d, *r, false)
	}); err != nil {
		t.Fatal(err)
	}
	end := "ffffffff-1111-4111-8111-ffffffffffff"
	fixture("cancel.json", map[string]any{"run_id": trialRun, "phase": "ending", "receipt_seq": 20})
	expect(writeAction("end", end, target.token(), ""), 200, `"state":"acknowledged"`)
	supervisor = "dead"
	putView("ending", "running", nil, 20)
	expect(read(), 200, `"verb":"end","state":"operator_required"`)
	expect(read(), 200, `"displaced_recovery":{"id":"`+replace+`"`)
	putView("ended", "cancelled", nil, 21)
	lookup(end, map[string]any{"admission": "accepted", "receipt_seq": 20, "settlement": "ended"})
	expect(call("POST", "/"+trialRoute+"/reconcile", `{"id":"`+end+`"}`, true, true), 200, `"state":"settled"`)
	expect(read(), 200, "Synthetic reply")
	calls := 0
	withdrawing := scope
	withdrawing.current = func(context.Context) bool {
		calls++
		return calls < 4 // Revoke on the final delivery fence for this settled operation.
	}
	if delivered, err := withdrawing.reconcile(t.Context(), trialRoute, end, cli); err == nil || delivered != "" {
		t.Fatalf("delivered operation state across withdrawal: %q, %v", delivered, err)
	}
	legacy := c.FixtureSnapshot()
	req := httptest.NewRequest("GET", "http://unix/api/v1/snapshot", nil)
	req.Header.Set("Fixture-Owner", "yes")
	w := httptest.NewRecorder()
	legacy.ServeHTTP(w, req)
	if strings.Contains(w.Body.String(), trialRun) || strings.Contains(w.Body.String(), trialSession) || strings.Contains(w.Body.String(), trialRoute) {
		t.Fatal("regular snapshot rediscovered trial IDs")
	}
	annotations, err := loadVisibility(home)
	if err != nil {
		t.Fatal(err)
	}
	hidden := annotations.Workspaces[workspace]
	hidden.Hidden, hidden.UpdatedAt = true, time.Now().Format(time.RFC3339Nano)
	annotations.Workspaces[workspace] = hidden
	if err := saveVisibility(home, annotations); err != nil {
		t.Fatal(err)
	}
	expect(read(), 404, "resource_not_found")
	expect(writeAction("end", "dddddddd-1111-4111-8111-dddddddddddd", target.token(), ""), 404, "resource_not_found")
}

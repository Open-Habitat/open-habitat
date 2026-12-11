//go:build linux

package provision

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"testing"
)

func TestCompanionNameRules(t *testing.T) {
	for person, want := range map[string]string{
		"alice":                     "alice-secrets",
		"abcdefghijklmnopqrstuvwx":  "abcdefghijklmnopqrstuvwx-secrets",
		"abcdefghijklmnopqrstuvwxy": "",
		"bob-secrets":               "",
		"../x":                      "",
	} {
		if got := companionName(person); got != want {
			t.Errorf("companionName(%q) = %q, want %q", person, got, want)
		}
	}
	for uid, ok := range map[uint32]bool{0: false, 99: false, 100: true, 999: true, 1000: false, 2100: false} {
		if companionUIDValid(uid) != ok {
			t.Errorf("companionUIDValid(%d) != %v", uid, ok)
		}
	}
}

// The ledger's companion record is as strict as the bindings around it.
func TestLedgerCompanionUIDIsStrict(t *testing.T) {
	dir := fixture(t)
	owner := uint32(os.Getuid())
	put(t, dir, "bindings.json", `{"version":1,"generation":7,"bindings":[{"id":"42","uid":1001,"username":"alice","companion_uid":901}]}`)
	if _, l, err := readState(dir, owner); err != nil || l.Bindings[0].CompanionUID != 901 || l.Bindings[0].identity().CompanionUID() != 901 {
		t.Fatal("valid companion record refused", err)
	}
	for name, ledger := range map[string]string{
		"explicit zero":            `{"id":"42","uid":1001,"username":"alice","companion_uid":0}`,
		"in the people's pool":     `{"id":"42","uid":1001,"username":"alice","companion_uid":1002}`,
		"a person's UID":           `{"id":"42","uid":1001,"username":"alice","companion_uid":1001}`,
		"below the system range":   `{"id":"42","uid":1001,"username":"alice","companion_uid":7}`,
		"name too long for suffix": `{"id":"42","uid":1001,"username":"abcdefghijklmnopqrstuvwxy","companion_uid":901}`,
		"shared by two people":     `{"id":"42","uid":1001,"username":"alice","companion_uid":901},{"id":"43","uid":1002,"username":"bob","companion_uid":901}`,
		"unknown field":            `{"id":"42","uid":1001,"username":"alice","companion":901}`,
	} {
		put(t, dir, "bindings.json", `{"version":1,"generation":7,"bindings":[`+ledger+`]}`)
		if _, _, err := readState(dir, owner); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	// A ledger beyond the old 4 KiB message bound still reads.
	var b strings.Builder
	for n := 0; n < 200; n++ {
		if n > 0 {
			b.WriteByte(',')
		}
		b.WriteString(`{"id":"` + number(uint32(100000+n)) + `","uid":` + number(uint32(2000+n)) + `,"username":"user` + number(uint32(n)) + `","companion_uid":` + number(uint32(200+n)) + `}`)
	}
	put(t, dir, "bindings.json", `{"version":1,"generation":7,"bindings":[`+b.String()+`]}`)
	if _, l, err := readState(dir, owner); err != nil || len(l.Bindings) != 200 {
		t.Fatal("large ledger refused", err)
	}
}

func TestPersonNamesNeverTakeTheCompanionSuffix(t *testing.T) {
	w, _ := writerFixture(t)
	w.AdmitAny = true
	if r := handle(w, "ensure", "42", "bob-secrets"); r.Failure != NameCollision {
		t.Fatal("a person took a companion name", r)
	}
	if r := handle(w, "ensure", "43", "bob"); r.Route == nil {
		t.Fatal(r)
	}
	if r := handle(w, "ensure", "44", "Bob-Secrets"); r.Failure != NameCollision {
		t.Fatal("case folding let a person take bob's companion name", r)
	}
	dir := fixture(t)
	put(t, dir, "allowlist.json", `{"version":1,"epoch":4,"ids":[{"id":"42"},{"id":"77","alternate":"alice-secrets"}]}`)
	if r := result(t, dir, request("ensure", "77", "x")); r.Failure != NameCollision {
		t.Fatal("an alternate took a companion name", r)
	}
}

// companionFake adds companions to the writer's fake host.
type companionFake struct {
	*fakeHost
	cmu       sync.Mutex
	next      uint32
	createErr bool
	created   []string
	started   []ExecutorIdentity
	// holds is what CompanionHolds answers; useErr fails StartCompanionUse.
	holds      bool
	useErr     bool
	useStarted []ExecutorIdentity
	// holdsKey is what CompanionHoldsKey answers; order records use and
	// service starts in sequence.
	holdsKey bool
	order    []string
}

func (h *companionFake) CreateCompanion(_ context.Context, i ExecutorIdentity) (uint32, error) {
	h.cmu.Lock()
	defer h.cmu.Unlock()
	if i.companionUID != 0 || h.createErr {
		return 0, errors.New("refused")
	}
	h.created = append(h.created, i.username)
	h.next++
	return h.next, nil
}
func (h *companionFake) VerifyCompanion(context.Context, ExecutorIdentity) error { return nil }
func (h *companionFake) StartCompanion(_ context.Context, i ExecutorIdentity) error {
	h.cmu.Lock()
	defer h.cmu.Unlock()
	h.started = append(h.started, i)
	return nil
}
func (h *companionFake) StartCompanionUse(_ context.Context, i ExecutorIdentity) error {
	h.cmu.Lock()
	defer h.cmu.Unlock()
	if h.useErr {
		return errors.New("refused")
	}
	h.useStarted = append(h.useStarted, i)
	h.order = append(h.order, "use:"+i.username)
	return nil
}
func (h *companionFake) StartCompanionService(_ context.Context, i ExecutorIdentity) error {
	h.cmu.Lock()
	defer h.cmu.Unlock()
	h.order = append(h.order, "service:"+i.username)
	return nil
}
func (h *companionFake) CompanionHoldsKey(ExecutorIdentity) bool { return h.holdsKey }
func (h *companionFake) CompanionHolds(ExecutorIdentity) bool    { return h.holds }

func ledgerOf(t *testing.T, w Writer) ledgerFile {
	t.Helper()
	_, l, err := readState(w.Dir, w.owner)
	if err != nil {
		t.Fatal(err)
	}
	return l
}

func TestProvideCompanionsRecordsEachOnce(t *testing.T) {
	w, h := writerFixture(t)
	if r := handle(w, "ensure", "42", "carol"); r.Route == nil {
		t.Fatal(r)
	}
	before := ledgerOf(t, w)
	c := &companionFake{fakeHost: h, next: 900}
	w.Executor = c
	var guards []string
	w.GuardEvent = func(s string) { guards = append(guards, s) }
	got := w.provideCompanions(context.Background(), "")
	if len(got) != 1 || got[0].username != "carol" || got[0].companionUID != 901 || got[0].uid != before.Bindings[0].UID {
		t.Fatalf("provided %+v", got)
	}
	after := ledgerOf(t, w)
	if after.Generation != before.Generation+1 || after.Bindings[0].CompanionUID != 901 {
		t.Fatalf("ledger %+v", after)
	}
	hb, err := os.ReadFile(filepath.Join(w.Dir, "head.json"))
	if err != nil || !strings.Contains(string(hb), `"generation":`+number(uint32(after.Generation))) {
		t.Fatalf("head %s", hb)
	}
	// A second pass creates nothing and returns the recorded companion.
	got = w.provideCompanions(context.Background(), "")
	if len(got) != 1 || got[0].companionUID != 901 || len(c.created) != 1 || ledgerOf(t, w).Generation != after.Generation {
		t.Fatalf("second pass %+v created %v", got, c.created)
	}
	// Routes still name the person, never the companion.
	if r := handle(w, "authorize", "42", ""); r.Route == nil || r.Route.Username != "carol" {
		t.Fatal(r)
	}
	if len(guards) != 0 {
		t.Fatal(guards)
	}
}

func TestProvideCompanionsSkipsAndSurvivesFailures(t *testing.T) {
	w, h := writerFixture(t)
	if r := handle(w, "ensure", "42", "carol"); r.Route == nil {
		t.Fatal(r)
	}
	// 77 is bound but admitted by no source: it gets no companion.
	l := ledgerOf(t, w)
	l.Bindings = append(l.Bindings, binding{ID: "77", UID: 2102, Username: "zed"})
	put(t, w.Dir, "bindings.json", string(marshal(l)))
	before := ledgerOf(t, w)
	c := &companionFake{fakeHost: h, next: 900, createErr: true}
	w.Executor = c
	var guards []string
	w.GuardEvent = func(s string) { guards = append(guards, s) }
	if got := w.provideCompanions(context.Background(), ""); len(got) != 0 {
		t.Fatalf("provided %+v", got)
	}
	if after := ledgerOf(t, w); after.Generation != before.Generation || after.Bindings[0].CompanionUID != 0 {
		t.Fatalf("a failed creation changed the ledger: %+v", after)
	}
	if len(guards) != 1 || guards[0] != "companion_unavailable" {
		t.Fatal(guards)
	}
	// The person's own route is untouched by the companion's failure.
	if r := handle(w, "authorize", "42", ""); r.Route == nil {
		t.Fatal("companion failure denied the person", r)
	}
	c.createErr = false
	got := w.provideCompanions(context.Background(), "")
	if len(got) != 1 || got[0].username != "carol" {
		t.Fatalf("provided %+v", got)
	}
	for _, name := range c.created {
		if name == "zed" {
			t.Fatal("an unadmitted binding got a companion")
		}
	}
	// A UID already recorded for someone is never recorded again.
	l = ledgerOf(t, w)
	l.Bindings[1].CompanionUID = 0
	put(t, w.Dir, "bindings.json", string(marshal(l)))
	w.AdmitAny = true
	c.next = 900 // the next creation answers 901, carol's companion
	guards = nil
	got = w.provideCompanions(context.Background(), "77")
	if len(got) != 0 || ledgerOf(t, w).Bindings[1].CompanionUID != 0 || len(guards) != 1 {
		t.Fatalf("recorded a taken companion UID: %+v %v", got, guards)
	}
}

func TestStartCompanionsAfterProvision(t *testing.T) {
	w, h := writerFixture(t)
	if r := handle(w, "ensure", "42", "carol"); r.Route == nil {
		t.Fatal(r)
	}
	c := &companionFake{fakeHost: h, next: 900}
	w.Executor = c
	var events []string
	w.CompanionEvent = func(user string, ok bool) {
		if ok {
			events = append(events, user)
		}
	}
	w.startCompanions(context.Background(), "")
	if len(c.started) != 1 || c.started[0].companionUID != 901 || len(events) != 1 || events[0] != "carol" {
		t.Fatalf("started %+v events %v", c.started, events)
	}
}

func fakeNSS(t *testing.T, records map[string]string) func(context.Context, string, ...string) ([]byte, error) {
	t.Helper()
	return func(_ context.Context, path string, args ...string) ([]byte, error) {
		if path != getent {
			t.Fatalf("ran %s %v", path, args)
		}
		if r, ok := records[strings.Join(args, " ")]; ok {
			return []byte(r + "\n"), nil
		}
		return nil, errors.New("exit status 2")
	}
}

func TestCompanionRecordIsExact(t *testing.T) {
	i := ExecutorIdentity{provider: "github", id: "42", username: "carol", uid: 2100, companionUID: 901}
	good := map[string]string{
		"passwd carol-secrets":     "carol-secrets:x:901:902::/nonexistent:/usr/sbin/nologin",
		"passwd 901":               "carol-secrets:x:901:902::/nonexistent:/usr/sbin/nologin",
		"group carol-secrets":      "carol-secrets:x:902:",
		"group 902":                "carol-secrets:x:902:",
		"initgroups carol-secrets": "carol-secrets",
	}
	e := NewLinuxHostExecutor(1001, 1002)
	e.run = fakeNSS(t, good)
	if err := e.companionRecord(context.Background(), i); err != nil {
		t.Fatal("exact record refused", err)
	}
	for name, change := range map[string][2]string{
		"login shell":         {"passwd carol-secrets", "carol-secrets:x:901:902::/nonexistent:/bin/sh"},
		"a home":              {"passwd carol-secrets", "carol-secrets:x:901:902::/home/carol:/usr/sbin/nologin"},
		"the person's group":  {"passwd carol-secrets", "carol-secrets:x:901:2100::/nonexistent:/usr/sbin/nologin"},
		"group members":       {"group carol-secrets", "carol-secrets:x:902:carol"},
		"supplementary group": {"initgroups carol-secrets", "carol-secrets 27"},
		"another UID by id":   {"passwd 901", "other:x:901:902::/nonexistent:/usr/sbin/nologin"},
	} {
		records := map[string]string{}
		for k, v := range good {
			records[k] = v
		}
		records[change[0]] = change[1]
		e.run = fakeNSS(t, records)
		if e.companionRecord(context.Background(), i) == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	e.run = fakeNSS(t, good)
	for name, bad := range map[string]ExecutorIdentity{
		"companion is the person":  {provider: "github", id: "42", username: "carol", uid: 901, companionUID: 901},
		"companion is the gateway": {provider: "github", id: "42", username: "carol", uid: 2100, companionUID: 1001},
		"no companion recorded":    {provider: "github", id: "42", username: "carol", uid: 2100},
	} {
		if e.companionRecord(context.Background(), bad) == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}

func companionUnitOutputs(person string) map[string]string {
	pre := "ExecStartPre={ path=/opt/open-habitat/current/open-habitat ; argv[]=/opt/open-habitat/current/open-habitat secrets-activation-check " + person + " ; ignore_errors=no ; start_time=[n/a] ; stop_time=[n/a] ; pid=0 ; code=(null) ; status=0/0 }"
	exec := "ExecStart={ path=/opt/open-habitat/current/open-habitat ; argv[]=/opt/open-habitat/current/open-habitat secrets exec --person " + person + " ; ignore_errors=no ; start_time=[n/a] ; stop_time=[n/a] ; pid=0 ; code=(null) ; status=0/0 }"
	return map[string]string{
		"socket":  "LoadState=loaded\nFragmentPath=/etc/systemd/system/open-habitat-secrets@.socket\nSocketMode=0660\nDirectoryMode=0710\nSocketUser=" + person + "-secrets\nSocketGroup=open-habitat-gateway\nRemoveOnStop=yes\nFileDescriptorName=secrets\nTriggers=open-habitat-secrets@" + person + ".service\nListen=/run/open-habitat/users/" + person + "/secrets.sock (Stream)\nAccept=no\nDropInPaths=\n" + pre + "\n",
		"use":     "LoadState=loaded\nFragmentPath=/etc/systemd/system/open-habitat-secrets-use@.socket\nSocketMode=0660\nSocketUser=\nSocketGroup=\nRemoveOnStop=yes\nFileDescriptorName=microsoft\nTriggers=open-habitat-secrets@" + person + ".service\nListen=/run/oh-egress/" + person + "/microsoft.sock (Stream)\nAccept=no\nDropInPaths=\n" + pre + "\n",
		"service": "LoadState=loaded\nUser=" + person + "-secrets\nGroup=" + person + "-secrets\nSupplementaryGroups=\nNoNewPrivileges=yes\nProtectHome=yes\nDynamicUser=no\nDropInPaths=\nKillMode=control-group\nEnvironmentFiles=/run/oh-egress/" + person + ".uid (ignore_errors=no)\n" + exec + "\n",
	}
}

func TestCompanionUnitPolicyRefusesWidening(t *testing.T) {
	i := ExecutorIdentity{provider: "github", id: "42", username: "carol", uid: 2100, companionUID: 901}
	run := func(out map[string]string) func(context.Context, string, ...string) ([]byte, error) {
		return func(_ context.Context, path string, args ...string) ([]byte, error) {
			if path != systemctl || args[0] != "show" {
				t.Fatalf("ran %s %v", path, args)
			}
			if strings.HasPrefix(args[1], "open-habitat-secrets-use@") {
				return []byte(out["use"]), nil
			}
			if strings.HasSuffix(args[1], ".socket") {
				return []byte(out["socket"]), nil
			}
			return []byte(out["service"]), nil
		}
	}
	e := NewLinuxHostExecutor(1001, 1002)
	e.run = run(companionUnitOutputs("carol"))
	if err := e.companionUnitPolicy(context.Background(), i); err != nil {
		t.Fatal("installed policy refused", err)
	}
	// A predecessor installation has no use socket template; systemd shows
	// such an instance as not found, with the defaults of an unset unit.
	predecessor := companionUnitOutputs("carol")
	predecessor["use"] = "SocketUser=\nSocketGroup=\nSocketMode=0666\nAccept=no\nRemoveOnStop=no\nFileDescriptorName=open-habitat-secrets-use@carol.socket\nTriggers=\nLoadState=not-found\nFragmentPath=\nDropInPaths=\n"
	e.run = run(predecessor)
	if err := e.companionUnitPolicy(context.Background(), i); err != nil {
		t.Fatal("installation without the use template refused", err)
	}
	for name, change := range map[string][3]string{
		"a TCP listener":           {"socket", "Listen=/run/open-habitat/users/carol/secrets.sock (Stream)", "Listen=0.0.0.0:7000 (Stream)"},
		"a world-writable socket":  {"socket", "SocketMode=0660", "SocketMode=0666"},
		"the person's group":       {"socket", "SocketGroup=open-habitat-gateway", "SocketGroup=carol"},
		"no activation check":      {"socket", "ExecStartPre={", "ExecStartPost={"},
		"another check":            {"socket", "secrets-activation-check carol", "secrets-activation-check alice"},
		"run as the person":        {"service", "User=carol-secrets", "User=carol"},
		"run as root":              {"service", "User=carol-secrets", "User=root"},
		"a supplementary group":    {"service", "SupplementaryGroups=", "SupplementaryGroups=carol"},
		"leaves children running":  {"service", "KillMode=control-group", "KillMode=process"},
		"another person's pin":     {"service", "/oh-egress/carol.uid", "/oh-egress/alice.uid"},
		"home access":              {"service", "ProtectHome=yes", "ProtectHome=no"},
		"privilege gain":           {"service", "NoNewPrivileges=yes", "NoNewPrivileges=no"},
		"another person's command": {"service", "--person carol", "--person alice"},
		"an extra argument":        {"service", "--person carol ;", "--person carol --root / ;"},
		"a service drop-in":        {"service", "DropInPaths=", "DropInPaths=/etc/systemd/system/open-habitat-secrets@carol.service.d/caps.conf"},
		"a socket drop-in":         {"socket", "DropInPaths=", "DropInPaths=/etc/systemd/system/open-habitat-secrets@.socket.d/x.conf"},
		"use socket for anyone":    {"use", "SocketMode=0660", "SocketMode=0666"},
		"use socket chowned":       {"use", "SocketUser=\n", "SocketUser=carol-secrets\n"},
		"use socket group chowned": {"use", "SocketGroup=\n", "SocketGroup=carol\n"},
		"use socket over TCP":      {"use", "Listen=/run/oh-egress/carol/microsoft.sock (Stream)", "Listen=0.0.0.0:7001 (Stream)"},
		"a second use listener":    {"use", "Accept=no\n", "Listen=/run/oh-egress/carol/other.sock (Stream)\nAccept=no\n"},
		"use socket in the home":   {"use", "/run/oh-egress/carol/microsoft.sock", "/home/carol/microsoft.sock"},
		"use socket to the daemon": {"use", "Triggers=open-habitat-secrets@carol.service", "Triggers=open-habitat-daemon@carol.service"},
		"use socket unchecked":     {"use", "ExecStartPre={", "ExecStartPost={"},
		"use socket drop-in":       {"use", "DropInPaths=", "DropInPaths=/etc/systemd/system/open-habitat-secrets-use@.socket.d/x.conf"},
		"use socket accepts":       {"use", "Accept=no", "Accept=yes"},
		"use socket drop-in only":  {"use", "LoadState=loaded\nFragmentPath=/etc/systemd/system/open-habitat-secrets-use@.socket", "LoadState=loaded\nFragmentPath="},
	} {
		out := companionUnitOutputs("carol")
		if !strings.Contains(out[change[0]], change[1]) {
			t.Fatalf("%s: fixture lacks %q", name, change[1])
		}
		out[change[0]] = strings.Replace(out[change[0]], change[1], change[2], 1)
		e.run = run(out)
		if e.companionUnitPolicy(context.Background(), i) == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}

// TestCompanionAccountAsRoot runs as the container's root with real account
// tools (scripts/test-secrets-companion-uids.sh): the broker creates exactly
// a system companion, refuses one whose name exists, and removes the
// companion's processes, state and account with the person.
func TestCompanionAccountAsRoot(t *testing.T) {
	if os.Getenv("PROVISION_UID_CONTAINER") != "1" {
		t.Skip("requires the disposable root container")
	}
	if os.Geteuid() != 0 {
		t.Fatal("the container proof runs as root, like the broker")
	}
	e := NewLinuxHostExecutor(21900, 21900)
	ctx := context.Background()
	carol := ExecutorIdentity{provider: "github", id: "42", username: "carol", uid: 22001}
	uid, err := e.CreateCompanion(ctx, carol)
	if err != nil || !companionUIDValid(uid) {
		t.Fatal("create", uid, err)
	}
	carol.companionUID = uid
	if err := e.companionRecord(ctx, carol); err != nil {
		t.Fatal("record of a created companion", err)
	}
	if _, err := e.CreateCompanion(ctx, ExecutorIdentity{provider: "github", id: "42", username: "carol", uid: 22001}); err == nil {
		t.Fatal("created over an existing companion account")
	}
	// alice-secrets exists in the container without any ledger record: it is
	// never adopted.
	if _, err := e.CreateCompanion(ctx, ExecutorIdentity{provider: "github", id: "43", username: "alice", uid: 21001}); err == nil {
		t.Fatal("adopted an existing account of the companion's name")
	}
	// A leftover state directory is refused too.
	if err := os.MkdirAll(companionStateFor("dave"), 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := e.CreateCompanion(ctx, ExecutorIdentity{provider: "github", id: "44", username: "dave", uid: 22002}); err == nil {
		t.Fatal("created beside a leftover state directory")
	}
	if _, found, _ := e.lookup(ctx, "passwd", "dave-secrets"); found {
		t.Fatal("a refused creation left an account")
	}
	// Removal: state owned by the companion, a file in it, then everything goes.
	state := companionStateFor("carol")
	if err := os.MkdirAll(state, 0700); err != nil {
		t.Fatal(err)
	}
	os.Chown(state, int(uid), int(uid))
	if err := os.WriteFile(filepath.Join(state, "cache"), []byte("synthetic"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := e.removeCompanion(ctx, carol); err != nil {
		t.Fatal("remove", err)
	}
	if _, err := os.Lstat(state); !os.IsNotExist(err) {
		t.Fatal("state remains", err)
	}
	for _, key := range []string{"carol-secrets", number(uid)} {
		if _, found, _ := e.lookup(ctx, "passwd", key); found {
			t.Fatal("account remains", key)
		}
	}
	if _, found, _ := e.lookup(ctx, "group", "carol-secrets"); found {
		t.Fatal("group remains")
	}
	if err := e.removeCompanion(ctx, carol); err != nil {
		t.Fatal("a repeated removal must succeed", err)
	}
	// A companion UID that now belongs to another account is never signalled
	// or deleted: the observation comes before any destructive step.
	if _, err := e.command(ctx, useradd, "--system", "--user-group", "--no-create-home", "--home-dir", "/nonexistent", "--shell", "/usr/sbin/nologin", "--", "unrelated-svc"); err != nil {
		t.Fatal(err)
	}
	rec, _, _ := e.lookup(ctx, "passwd", "unrelated-svc")
	other, _ := parseUID(strings.Split(rec, ":")[2])
	sleeper := exec.Command("/bin/sleep", "60")
	sleeper.SysProcAttr = &syscall.SysProcAttr{Credential: &syscall.Credential{Uid: other, Gid: other, Groups: []uint32{}}}
	if err := sleeper.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { sleeper.Process.Kill(); sleeper.Wait() }()
	if err := e.removeCompanion(ctx, ExecutorIdentity{provider: "github", id: "46", username: "frank", uid: 22004, companionUID: other}); err == nil {
		t.Fatal("removed a companion whose UID belongs to another account")
	}
	if err := sleeper.Process.Signal(syscall.Signal(0)); err != nil {
		t.Fatal("killed the other account's process", err)
	}
	// A state directory owned by someone else is never deleted.
	foreign := companionStateFor("erin")
	os.MkdirAll(foreign, 0700)
	os.Chown(foreign, 21001, 21001)
	if err := e.removeCompanion(ctx, ExecutorIdentity{provider: "github", id: "45", username: "erin", uid: 22003, companionUID: 950}); err == nil {
		t.Fatal("removed a state directory the companion does not own")
	}
	if _, err := os.Lstat(foreign); err != nil {
		t.Fatal("foreign state removed", err)
	}
}

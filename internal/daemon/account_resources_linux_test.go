//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

type fakeProcProcess struct {
	pid        int
	comm       string
	ppid       int
	pgrp       int
	session    int
	state      string
	utime      uint64
	stime      uint64
	startTicks uint64
	pssKB      *uint64
	readBytes  *uint64
	writeBytes *uint64
}

type fakeProcTB interface {
	Helper()
	TempDir() string
	Fatal(args ...any)
}

type fakeProcRoot struct {
	t      fakeProcTB
	root   string
	home   string
	uid    uint32
	now    time.Time
	uptime float64
	procs  map[int]fakeProcProcess
}

func newFakeProcRoot(t fakeProcTB, now time.Time) *fakeProcRoot {
	t.Helper()
	f := &fakeProcRoot{t: t, root: t.TempDir(), home: t.TempDir(), uid: uint32(os.Geteuid()), now: now, uptime: 1000, procs: map[int]fakeProcProcess{}}
	f.writeUptime()
	return f
}

func (f *fakeProcRoot) writeUptime() {
	if err := os.WriteFile(filepath.Join(f.root, "uptime"), []byte(fmt.Sprintf("%.2f 0.00\n", f.uptime)), 0600); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fakeProcRoot) add(p fakeProcProcess) {
	f.t.Helper()
	if p.state == "" {
		p.state = "S"
	}
	if p.session == 0 {
		p.session = p.pid
	}
	if p.pgrp == 0 {
		p.pgrp = p.pid
	}
	f.procs[p.pid] = p
	f.write(p)
}

func (f *fakeProcRoot) write(p fakeProcProcess) {
	f.t.Helper()
	dir := filepath.Join(f.root, fmt.Sprintf("%d", p.pid))
	if err := os.MkdirAll(dir, 0700); err != nil {
		f.t.Fatal(err)
	}
	write := func(name, body string) {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(body), 0600); err != nil {
			f.t.Fatal(err)
		}
	}
	write("status", fmt.Sprintf("Name:\t%s\nState:\t%s\nUid:\t%d\t%d\t%d\t%d\n", p.comm, p.state, f.uid, f.uid, f.uid, f.uid))
	fields := []string{
		p.state, fmt.Sprint(p.ppid), fmt.Sprint(p.pgrp), fmt.Sprint(p.session),
		"0", "0", "0", "0", "0", "0", "0",
		fmt.Sprint(p.utime), fmt.Sprint(p.stime), "0", "0", "20", "0", "1", "0",
		fmt.Sprint(p.startTicks), "0", "0",
	}
	write("stat", fmt.Sprintf("%d (%s) %s\n", p.pid, p.comm, strings.Join(fields, " ")))
	write("comm", p.comm+"\n")
	if p.pssKB != nil {
		write("smaps_rollup", fmt.Sprintf("Pss:\t%d kB\n", *p.pssKB))
	}
	if p.readBytes != nil && p.writeBytes != nil {
		write("io", fmt.Sprintf("read_bytes: %d\nwrite_bytes: %d\n", *p.readBytes, *p.writeBytes))
	}
}

func (f *fakeProcRoot) removeFile(pid int, name string) {
	f.t.Helper()
	if err := os.Remove(filepath.Join(f.root, fmt.Sprintf("%d", pid), name)); err != nil {
		f.t.Fatal(err)
	}
}

func fpUint(v uint64) *uint64 { return &v }

func fakeRun(id, owner string, pid int, kind, status, created, updated string) nativeSpinoff {
	var r nativeSpinoff
	r.ID, r.Kind, r.Status = id, kind, status
	r.RunRoot = "formats/5/records/" + id
	r.CreatedAt = created
	r.Supervisor.PID = &pid
	r.Supervisor.State = "alive"
	r.Supervisor.Alive = true
	r.Creator = &struct {
		Harness   string `json:"harness"`
		SessionID string `json:"session_id"`
	}{Harness: "pi", SessionID: owner}
	r.Manifest.UpdatedAt = updated
	return r
}

func fakeNodeRecord(t *testing.T, home, runID string, pid int, startTicks uint64) {
	t.Helper()
	dir := filepath.Join(home, ".taskfleet", "formats", "5", "records", runID, "nodes")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	body := fmt.Sprintf(`{"schema_version":5,"run_id":%q,"node_id":"n-0001","agent_pid":%d,"agent_pid_start_identity":"linux:%d"}`, runID, pid, startTicks)
	if err := os.WriteFile(filepath.Join(dir, "n-0001.json"), []byte(body), 0600); err != nil {
		t.Fatal(err)
	}
}

func fakeController(t *testing.T, f *fakeProcRoot, sessions map[string]*conversation) *ConversationController {
	t.Helper()
	return &ConversationController{
		cfg:               transport.Config{UID: int(f.uid), Home: f.home},
		home:              f.home,
		sessions:          sessions,
		trusted:           func(*http.Request) bool { return true },
		resourcesProcRoot: f.root,
		resourcesNow:      func() time.Time { return f.now },
	}
}

// testConversationPi builds a Pi session whose fake process is this test
// process, so the real bridge peer check can be exercised against a fake
// companion socket without starting a real Pi.
func testConversationPi(t *testing.T, id string, startTicks uint64, bridge func(net.Conn)) *conversation {
	t.Helper()
	// The fake proc root carries a synthetic process under this test's pid;
	// the bridge peer is this test process, whose kernel identity is checked
	// by dialProcesses.
	p := testProcessPeer(t, os.Getpid(), bridge)
	p.processStartTicks = startTicks
	return &conversation{id: id, rpc: p, state: "idle"}
}

func TestAccountResourcesSweepAttributesKnownWorkAndUnknown(t *testing.T) {
	now := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	f := newFakeProcRoot(t, now)
	const (
		convA  = "11111111-1111-4111-8111-111111111111"
		convB  = "22222222-2222-4222-8222-222222222222"
		worker = "01m00000000000000000000001"
		reused = "01m00000000000000000000002"
	)
	piPID := os.Getpid()
	piStart := uint64(10000) // 100 s after boot, age 900 s
	f.add(fakeProcProcess{pid: piPID, comm: "node", ppid: 1, pgrp: piPID, startTicks: piStart, pssKB: fpUint(1024), readBytes: fpUint(10), writeBytes: fpUint(20)})
	f.add(fakeProcProcess{pid: 101, comm: "python3", ppid: piPID, pgrp: piPID, startTicks: 11000, pssKB: fpUint(2048), readBytes: fpUint(100), writeBytes: fpUint(200)})
	// Detached process group attested by the bridge: its parent link is gone,
	// but its launch identity and process group prove conversation membership.
	f.add(fakeProcProcess{pid: 102, comm: "magick", ppid: 1, pgrp: 102, session: 102, startTicks: 12000, pssKB: fpUint(3072), readBytes: fpUint(1000), writeBytes: fpUint(2000)})
	f.add(fakeProcProcess{pid: 103, comm: "convert", ppid: 102, pgrp: 102, session: 102, startTicks: 12500, pssKB: fpUint(512), readBytes: fpUint(10), writeBytes: fpUint(20)})
	// Worker supervisor and child, created around their wall-clock start.
	supStart := uint64(20000)
	supAge := time.Duration((f.uptime - float64(supStart)/procClockTicks) * float64(time.Second))
	supAt := now.Add(-supAge)
	f.add(fakeProcProcess{pid: 200, comm: "taskfleet", ppid: 1, pgrp: 200, startTicks: supStart, pssKB: fpUint(4096), readBytes: fpUint(5), writeBytes: fpUint(6)})
	f.add(fakeProcProcess{pid: 201, comm: "python3", ppid: 200, pgrp: 200, startTicks: 20500, pssKB: fpUint(1024), readBytes: fpUint(1), writeBytes: fpUint(2)})
	// A Taskfleet record whose number now names a much newer process is not
	// attributed to that old worker.
	f.add(fakeProcProcess{pid: 202, comm: "sh", ppid: 1, pgrp: 202, startTicks: 90000, pssKB: fpUint(64), readBytes: fpUint(0), writeBytes: fpUint(0)})
	// Own rows carry the kernel's short comm even when it is not in any
	// fixed word list; command line and path metadata never cross.
	f.add(fakeProcProcess{pid: 300, comm: "secret-command-value", ppid: 1, pgrp: 300, startTicks: 30000, pssKB: fpUint(128), readBytes: fpUint(2), writeBytes: fpUint(3)})
	f.add(fakeProcProcess{pid: 301, comm: "bad/name\n", ppid: 1, pgrp: 301, startTicks: 31000, pssKB: fpUint(64), readBytes: fpUint(0), writeBytes: fpUint(0)})

	bridge := testConversationPi(t, convA, piStart, func(c net.Conn) {
		var q map[string]any
		if json.NewDecoder(c).Decode(&q) != nil {
			return
		}
		json.NewEncoder(c).Encode(map[string]any{"ok": true, "data": map[string]any{
			"protocol": 1,
			"processes": []any{map[string]any{
				"id": "proc_abcd", "pid": 102, "pgid": 102, "start_time": 12000,
				"start_ticks": 12000, "status": "running",
			}},
		}})
	})
	c := fakeController(t, f, map[string]*conversation{convA: bridge})
	created := supAt.Add(-time.Second).UTC().Format(time.RFC3339Nano)
	updated := now.UTC().Format(time.RFC3339Nano)
	runs := []nativeSpinoff{
		fakeRun(worker, convB, 200, "spinoff", "running", created, updated),
		fakeRun(reused, convB, 202, "spinoff", "running", created, supAt.Add(-time.Hour).UTC().Format(time.RFC3339Nano)),
	}
	c.resourcesTaskfleet = func(context.Context) ([]nativeSpinoff, bool) { return runs, true }
	fakeNodeRecord(t, f.home, worker, 200, supStart)
	// The reused worker record still names its old launch ticks, which the new
	// process at that PID does not match.
	fakeNodeRecord(t, f.home, reused, 202, 15000)
	// A second live conversation with only its Pi process is not needed for
	// attribution; the worker's owner id is still carried.
	snap, err := c.accountResourcesSnapshot(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if snap.Coverage != "complete" || snap.Truncated || !snap.PSSComplete || snap.OwnPSSBytes == 0 {
		t.Fatalf("snapshot: %+v", snap)
	}
	byKind := map[string]map[int]string{}
	for _, g := range snap.Groups {
		m := map[int]string{}
		for _, p := range g.Processes {
			m[p.PID] = p.Program
			if p.MemoryBytes == nil || p.AgeSeconds == 0 {
				t.Fatalf("missing measurement on %d: %+v", p.PID, p)
			}
			if p.CPUBP != nil || p.DiskBytesPerSecond != nil {
				t.Fatalf("first observation invented a rate on %d: %+v", p.PID, p)
			}
		}
		byKind[g.Kind+"|"+deref(g.AgentID)+"|"+deref(g.RunID)] = m
	}
	if got := byKind["conversation|pi:"+convA+"|"]; got == nil || got[piPID] != "node" || got[101] != "python3" || got[102] != "magick" || got[103] != "convert" {
		t.Fatalf("conversation group: %+v", byKind)
	}
	if got := byKind["worker|pi:"+convB+"|"+worker]; got == nil || len(got) != 2 || got[200] != "taskfleet" || got[201] != "python3" {
		t.Fatalf("worker group: %+v", byKind)
	}
	if got := byKind["unassociated||"]; got == nil || got[202] != "sh" || got[300] != "secret-command-value" || got[301] != "badname" {
		t.Fatalf("unassociated group: %+v", byKind)
	}
	if _, found := byKind["worker|pi:"+convB+"|"+reused]; found {
		t.Fatal("reused PID attributed to old worker")
	}
	wire, _ := json.Marshal(snap.reply())
	for _, secret := range []string{"read_bytes", "smaps_rollup"} {
		if strings.Contains(string(wire), secret) {
			t.Fatalf("private value escaped: %s in %s", secret, wire)
		}
	}

	// A second observation after two seconds develops CPU and disk rates from
	// the same process identities.
	f.now = now.Add(2 * time.Second)
	f.uptime += 2
	f.writeUptime()
	p := f.procs[101]
	p.utime += 200 // 2 cores over 2 s
	p.stime += 0
	p.readBytes = fpUint(100 + 20000)
	p.writeBytes = fpUint(200 + 20000)
	f.procs[101] = p
	f.write(p)
	snap, err = c.accountResourcesSnapshot(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, g := range snap.Groups {
		for _, row := range g.Processes {
			if row.PID == 101 {
				found = true
				if row.CPUBP == nil || *row.CPUBP == 0 || row.DiskBytesPerSecond == nil || *row.DiskBytesPerSecond == 0 {
					t.Fatalf("rates missing on second sweep: %+v", row)
				}
			}
		}
	}
	if !found {
		t.Fatal("101 missing on second sweep")
	}
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func TestAccountResourcesIncompleteSweepIsPartialAndUnknown(t *testing.T) {
	now := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	f := newFakeProcRoot(t, now)
	f.add(fakeProcProcess{pid: 500, comm: "sleep", ppid: 1, startTicks: 10000, pssKB: fpUint(1024), readBytes: fpUint(1), writeBytes: fpUint(2)})
	f.add(fakeProcProcess{pid: 501, comm: "sleep", ppid: 1, startTicks: 10000, readBytes: fpUint(1), writeBytes: fpUint(2)})
	c := fakeController(t, f, map[string]*conversation{})
	snap, err := c.accountResourcesSnapshot(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if snap.Coverage != "partial" || snap.PSSComplete || snap.OwnPSSBytes != 0 {
		t.Fatalf("missing PSS sweep: %+v", snap)
	}
	for _, g := range snap.Groups {
		for _, p := range g.Processes {
			if p.PID == 501 && p.MemoryBytes != nil {
				t.Fatalf("missing PSS shown as value: %+v", p)
			}
		}
	}

	// Missing io is a partial measurement too, while PSS remains visible.
	f2 := newFakeProcRoot(t, now)
	f2.add(fakeProcProcess{pid: 600, comm: "sleep", ppid: 1, startTicks: 10000, pssKB: fpUint(1024)})
	c2 := fakeController(t, f2, map[string]*conversation{})
	snap, err = c2.accountResourcesSnapshot(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if snap.Coverage != "partial" || snap.PSSComplete || len(snap.Groups) != 1 || snap.Groups[0].Processes[0].MemoryBytes == nil {
		t.Fatalf("missing io sweep: %+v", snap)
	}
}

func TestAccountResourcesOneSweepAndRowBound(t *testing.T) {
	now := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	f := newFakeProcRoot(t, now)
	for i := 0; i < 520; i++ {
		pid := 1000 + i
		f.add(fakeProcProcess{pid: pid, comm: "sleep", ppid: 1, pgrp: pid, startTicks: uint64(10000 + i), pssKB: fpUint(64), readBytes: fpUint(0), writeBytes: fpUint(0)})
	}
	var calls atomic.Int32
	block := make(chan struct{})
	entered := make(chan struct{}, 1)
	c := fakeController(t, f, map[string]*conversation{})
	c.resourcesTaskfleet = func(context.Context) ([]nativeSpinoff, bool) {
		if calls.Add(1) == 1 {
			entered <- struct{}{}
			<-block
		}
		return nil, true
	}
	const n = 5
	results := make(chan *accountResourcesSnapshot, n)
	errs := make(chan error, n)
	for i := 0; i < n; i++ {
		go func() {
			s, err := c.accountResourcesSnapshot(context.Background())
			results <- s
			errs <- err
		}()
	}
	select {
	case <-entered:
	case <-time.After(time.Second):
		t.Fatal("sweep did not start")
	}
	time.Sleep(10 * time.Millisecond)
	if calls.Load() != 1 {
		t.Fatalf("concurrent tabs caused %d sweeps", calls.Load())
	}
	close(block)
	var first *accountResourcesSnapshot
	for i := 0; i < n; i++ {
		s := <-results
		if err := <-errs; err != nil {
			t.Fatal(err)
		}
		if first == nil {
			first = s
		} else if s != first {
			t.Fatal("concurrent waits got different sweeps")
		}
	}
	if first.SampledAt != now || !first.Truncated || first.Coverage != "complete" || len(first.Groups) != 1 || len(first.Groups[0].Processes) != accountResourcesMaxRows {
		t.Fatalf("bounded sweep: %+v", first)
	}
	if first.OwnPSSBytes != 520*64*1024 {
		t.Fatalf("own PSS missed hidden rows: %d", first.OwnPSSBytes)
	}
	// Within the share window even a new request reuses the snapshot.
	again, err := c.accountResourcesSnapshot(context.Background())
	if err != nil || again != first || calls.Load() != 1 {
		t.Fatalf("shared snapshot not reused: %v %d", err, calls.Load())
	}
}

func TestAccountResourcesHTTPShapeAndTrust(t *testing.T) {
	now := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	f := newFakeProcRoot(t, now)
	f.add(fakeProcProcess{pid: 700, comm: "sleep", ppid: 1, startTicks: 10000, pssKB: fpUint(1024), readBytes: fpUint(0), writeBytes: fpUint(0)})
	c := fakeController(t, f, map[string]*conversation{})
	call := func(method, target string, trusted bool) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, target, nil)
		req.Host = "unix"
		req.ProtoMajor, req.ProtoMinor = 1, 1
		req.RequestURI = req.URL.RequestURI()
		c.trusted = func(*http.Request) bool { return trusted }
		w := httptest.NewRecorder()
		c.accountResourcesHTTP(w, req)
		return w
	}
	if w := call(http.MethodGet, "http://unix"+accountResourcesPath, true); w.Code != 200 {
		t.Fatalf("get: %d %s", w.Code, w.Body.String())
	} else {
		var root map[string]json.RawMessage
		if json.Unmarshal(w.Body.Bytes(), &root) != nil || len(root) != 7 || root["coverage"] == nil {
			t.Fatalf("daemon reply keys: %s", w.Body.String())
		}
		for _, key := range []string{"schema_version", "sampled_at", "coverage", "truncated", "groups", "own_pss_bytes", "pss_complete"} {
			if _, ok := root[key]; !ok {
				t.Fatalf("missing %s: %s", key, w.Body.String())
			}
		}
	}
	if w := call(http.MethodGet, "http://unix"+accountResourcesPath, false); w.Code != 403 {
		t.Fatalf("untrusted: %d", w.Code)
	}
	if w := call(http.MethodPost, "http://unix"+accountResourcesPath, true); w.Code != 405 || w.Header().Get("Allow") != "GET" {
		t.Fatalf("post: %d %v", w.Code, w.Header())
	}
	if w := call(http.MethodGet, "http://unix"+accountResourcesPath+"?x=1", true); w.Code != 400 {
		t.Fatalf("query: %d", w.Code)
	}
}

func TestAccountResourcesRejectsImpossibleLineageAndProvesVisibility(t *testing.T) {
	now := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	f := newFakeProcRoot(t, now)
	const conv = "11111111-1111-4111-8111-111111111111"
	piPID := os.Getpid()
	f.add(fakeProcProcess{pid: piPID, comm: "node", ppid: 1, pgrp: piPID, startTicks: 10000, pssKB: fpUint(1024), readBytes: fpUint(1), writeBytes: fpUint(2)})
	// A child created before its alleged parent is not a lineage edge: the
	// parent PID was reused later.
	f.add(fakeProcProcess{pid: 800, comm: "sh", ppid: piPID, pgrp: 800, session: 800, startTicks: 11000, pssKB: fpUint(64), readBytes: fpUint(1), writeBytes: fpUint(2)})
	f.add(fakeProcProcess{pid: 801, comm: "sleep", ppid: 800, pgrp: 801, session: 801, startTicks: 9000, pssKB: fpUint(64), readBytes: fpUint(1), writeBytes: fpUint(2)})
	bridge := testConversationPi(t, conv, 10000, func(c net.Conn) {
		var q map[string]any
		if json.NewDecoder(c).Decode(&q) != nil {
			return
		}
		json.NewEncoder(c).Encode(map[string]any{"ok": true, "data": map[string]any{"protocol": 1, "processes": []any{}}})
	})
	c := fakeController(t, f, map[string]*conversation{conv: bridge})
	snap, err := c.accountResourcesSnapshot(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	owner := map[int]string{}
	for _, g := range snap.Groups {
		for _, p := range g.Processes {
			owner[p.PID] = g.Kind
		}
	}
	if owner[800] != "conversation" || owner[801] == "conversation" {
		t.Fatalf("impossible child edge conferred ownership: %v", owner)
	}

	// With hidepid on, a own-UID process hidden from /proc but present in the
	// user slice cgroup makes coverage incomplete; with all listed PIDs seen it
	// is complete, and hidepid off needs no cgroup proof.
	root := t.TempDir()
	cg := t.TempDir()
	mustWrite := func(path, body string) {
		t.Helper()
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
	}
	mountinfo := "33 22 0:5 / /proc rw,nosuid,nodev,noexec,relatime - proc proc rw,gid=987,hidepid=invisible\n"
	mustWrite(filepath.Join(root, "self", "mountinfo"), mountinfo)
	mustWrite(filepath.Join(root, "self", "cgroup"), "0::/user.slice/user-1000.slice/user@1000.service/app.slice/daemon.service\n")
	sliceDir := filepath.Join(cg, "user.slice", "user-1000.slice", "user@1000.service", "app.slice", "daemon.service")
	mustWrite(filepath.Join(sliceDir, "cgroup.procs"), "100\n101\n")
	mustWrite(filepath.Join(root, "101", "stat"), "101 (sleep) S 1 101 101 0 0 0 0 0 0 0 0 0 0 0 20 0 1 0 5000 0 0\n")
	sample := &procSample{PID: 100, StartTicks: 1000, Cgroup: "/user.slice/user-1000.slice/user@1000.service/app.slice/daemon.service"}
	if visibilityComplete(root, cg, 1000, map[int]*procSample{100: sample}) {
		t.Fatal("hidden own process was accepted as complete")
	}
	mustWrite(filepath.Join(root, "101", "stat"), "101 (sleep) Z 1 101 101 0 0 0 0 0 0 0 0 0 0 0 20 0 1 0 5000 0 0\n")
	if !visibilityComplete(root, cg, 1000, map[int]*procSample{100: sample}) {
		t.Fatal("zombie blocked complete visibility")
	}
	mustWrite(filepath.Join(sliceDir, "cgroup.procs"), "100\n101\n")
	mustWrite(filepath.Join(root, "101", "stat"), "101 (sleep) S 1 101 101 0 0 0 0 0 0 0 0 0 0 0 20 0 1 0 5000 0 0\n")
	if !visibilityComplete(root, cg, 1000, map[int]*procSample{100: sample, 101: {PID: 101, StartTicks: 5000, Cgroup: sample.Cgroup}}) {
		t.Fatal("complete slice rejected")
	}
	mustWrite(filepath.Join(root, "self", "mountinfo"), "33 22 0:5 / /proc rw,nosuid,nodev,noexec,relatime - proc proc rw,gid=987,hidepid=off\n")
	if !visibilityComplete(root, cg, 1000, map[int]*procSample{100: sample}) {
		t.Fatal("hidepid off required cgroup proof")
	}
}

func TestAccountResourcesCPUUnitsOneBusyChild(t *testing.T) {
	shell, err := exec.LookPath("sh")
	if err != nil {
		t.Skip("sh unavailable")
	}
	cmd := exec.Command(shell, "-c", "while :; do :; done")
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = cmd.Process.Kill(); _ = cmd.Wait() }()
	time.Sleep(300 * time.Millisecond)
	home := t.TempDir()
	c := &ConversationController{
		cfg: transport.Config{UID: int(os.Geteuid()), Home: home}, home: home,
		sessions: map[string]*conversation{}, resourcesProcRoot: "/proc",
		resourcesNow: time.Now,
	}
	if _, err := c.accountResourcesSnapshot(context.Background()); err != nil {
		t.Fatal(err)
	}
	time.Sleep(1300 * time.Millisecond)
	snap, err := c.accountResourcesSnapshot(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	for _, g := range snap.Groups {
		for _, row := range g.Processes {
			if row.PID != cmd.Process.Pid {
				continue
			}
			if row.CPUBP == nil {
				t.Fatal("busy child had no CPU reading")
			}
			cores := float64(*row.CPUBP) / 10000
			if cores < 0.6 || cores > 1.4 {
				t.Fatalf("one busy child reported %.2f cores (cpu_bp %d)", cores, *row.CPUBP)
			}
			return
		}
	}
	t.Fatalf("busy child %d not found in own work snapshot", cmd.Process.Pid)
}

func TestAccountResourcesReadsOwnSmallChildProcess(t *testing.T) {
	sleep, err := exec.LookPath("sleep")
	if err != nil {
		t.Skip("sleep unavailable")
	}
	// The test owns exit. Do not give the process the same lifetime as the
	// readiness budget, since it must still be readable after becoming ready.
	cmd := exec.Command(sleep, "3600")
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = cmd.Process.Kill(); _ = cmd.Wait() }()
	pid := cmd.Process.Pid
	comm := fmt.Sprintf("/proc/%d/comm", pid)
	// Start returns when exec closes its pipe, before the kernel necessarily
	// publishes the new name. Require that publication before sampling.
	deadline := time.Now().Add(5 * time.Second)
	for {
		name, err := os.ReadFile(comm)
		if err != nil {
			t.Fatalf("read child identity: %v", err)
		}
		if string(name) == "sleep\n" {
			break
		}
		if !time.Now().Before(deadline) {
			t.Fatalf("child did not publish its exec name: %q", name)
		}
		time.Sleep(time.Millisecond)
	}
	ticks := readProcStartTicks(pid)
	if ticks == 0 {
		t.Fatal("no kernel start ticks for own child")
	}
	now := time.Now()
	uptime, ok := readProcUptime("/proc", now)
	if !ok {
		t.Skip("uptime unavailable")
	}
	c := &ConversationController{}
	sample, found, partial := c.readProcSample("/proc", pid, uint32(os.Geteuid()), now, uptime, true)
	if !found || partial || sample == nil {
		t.Fatalf("own child not read: found=%v partial=%v sample=%+v", found, partial, sample)
	}
	if sample.StartTicks != ticks || sample.PSS == nil || !sample.HasIO {
		t.Fatalf("own child incomplete: %+v", sample)
	}
	if sample.Program != "sleep" {
		t.Fatalf("unexpected program label %q", sample.Program)
	}
}

func BenchmarkAccountResourcesSweep300(b *testing.B) {
	now := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	f := newFakeProcRoot(b, now)
	for i := 0; i < 300; i++ {
		pid := 2000 + i
		f.add(fakeProcProcess{pid: pid, comm: "sleep", ppid: 1, pgrp: pid, startTicks: uint64(10000 + i), pssKB: fpUint(1024), readBytes: fpUint(100), writeBytes: fpUint(200)})
	}
	c := &ConversationController{
		cfg: transport.Config{UID: int(f.uid), Home: b.TempDir()}, home: b.TempDir(),
		sessions: map[string]*conversation{}, resourcesProcRoot: f.root,
		resourcesNow: func() time.Time { return f.now },
	}
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		f.now = now.Add(time.Duration(i+1) * 2 * time.Second)
		if _, err := c.sweepAccountResources(context.Background()); err != nil {
			b.Fatal(err)
		}
	}
}

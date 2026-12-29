//go:build linux

package daemon

import (
	"context"
	"encoding/json"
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
)

func TestResourceStop(t *testing.T) {
	path := filepath.Join(t.TempDir(), "p.sock")
	ln, err := net.Listen("unix", path)
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	var writes, reads atomic.Int32
	entered := make(chan struct{}, 10)
	reply := make(chan struct{})
	go func() {
		for {
			conn, err := ln.Accept()
			if err != nil {
				return
			}
			go func() {
				defer conn.Close()
				var q map[string]string
				if json.NewDecoder(conn).Decode(&q) != nil || q["stop_key"] != "175e175e-0010-4000-8000-000000000001" || q["session_id"] != ownershipTestID || q["generation"] != "native" || !resourceTargetPattern.MatchString(q["operation"]) {
					return
				}
				switch q["op"] {
				case "resource_stop":
					writes.Add(1)
					entered <- struct{}{}
					<-reply
					// Simulate a received write with a dropped acknowledgement.
				case "resource_stop_status":
					reads.Add(1)
					_ = json.NewEncoder(conn).Encode(map[string]any{"ok": true, "data": map[string]any{"result": "stopped"}})
				}
			}()
		}
	}()
	p := &piRPC{processSocket: path, processGeneration: "native", cmd: &exec.Cmd{Process: &os.Process{Pid: os.Getpid()}}, exited: make(chan struct{})}
	launch := resourceStopLaunch{session: ownershipTestID, rpc: p, id: procLaunchIdentity{PID: 1800, StartTicks: 309, ProcessID: "proc_aabb", StopKey: "175e175e-0010-4000-8000-000000000001"}}
	now := time.Now()
	c := &ConversationController{
		sessions:           map[string]*conversation{ownershipTestID: {rpc: p, state: "idle"}},
		resourcesTaskfleet: func(context.Context) ([]nativeSpinoff, bool) { return nil, true },
		resourcesNow:       func() time.Time { return now },
	}
	const id = "11111111-2222-4333-8444-555555555555"
	const id2 = "11111111-2222-4333-8444-555555555556"
	ctx := t.Context()
	target := *c.resourceStops.issue(launch, now)
	if duplicate := *c.resourceStops.issue(launch, now); duplicate != target {
		t.Fatal("resample did not reuse live target")
	}
	out := make(chan string, 1)
	go func() { out <- c.resourceStop(ctx, "login-one", id, target).Result }()
	select {
	case <-entered:
	case <-ctx.Done():
		t.Fatal("write did not reach fake bridge")
	case <-time.After(5 * time.Second):
		t.Fatal("write did not reach fake bridge")
	}
	if replay := c.resourceStop(ctx, "login-one", id, target).Result; replay != "pending" {
		t.Fatalf("same request in flight: %s", replay)
	}
	if other := c.resourceStop(ctx, "login-one", id2, target).Result; other != "refused" {
		t.Fatalf("another tab's fresh press: %s", other)
	}
	if other := c.resourceStopStatus(ctx, "login-two", id).Result; other != "unknown" {
		t.Fatalf("different session read operation: %s", other)
	}
	close(reply)
	if got := <-out; got != "unknown" {
		t.Fatalf("lost reply: %s", got)
	}
	if got := c.resourceStopStatus(ctx, "login-one", id).Result; got != "stopped" {
		t.Fatalf("read back native exit: %s", got)
	}
	if got := c.resourceStop(ctx, "login-one", id, target).Result; got != "stopped" || reads.Load() != 1 || writes.Load() != 1 {
		t.Fatalf("replay: %s, writes=%d reads=%d", got, writes.Load(), reads.Load())
	}
	restarted := &ConversationController{sessions: c.sessions}
	if got := restarted.resourceStopStatus(ctx, "login-one", id).Result; got != "unknown" {
		t.Fatalf("new daemon invented a receipt: %s", got)
	}
	if got := restarted.resourceStop(ctx, "login-one", id, target).Result; got != "unknown" || writes.Load() != 1 {
		t.Fatalf("new daemon replayed a write: %s, writes=%d", got, writes.Load())
	}

	now = now.Add(3 * time.Minute)
	if got := c.resourceStop(ctx, "login-one", id2, target).Result; got != "unknown" {
		t.Fatalf("expired target: %s", got)
	}
	fresh := *c.resourceStops.issue(launch, now)
	c.sessions[ownershipTestID] = &conversation{rpc: &piRPC{processGeneration: "replacement"}, state: "idle"}
	if got := c.resourceStop(ctx, "login-one", id2, fresh).Result; got != "refused" || writes.Load() != 1 {
		t.Fatalf("replacement owner accepted an old target: %s, writes=%d", got, writes.Load())
	}
}

func TestResourceStopTaskfleet(t *testing.T) {
	f := newFakeProcRoot(t, time.Now())
	launch := resourceStopLaunch{id: procLaunchIdentity{PID: 1800, StartTicks: 309}}
	c := &ConversationController{home: f.home, resourcesProcRoot: f.root}
	target := *c.resourceStops.issue(launch, time.Now())
	run := fakeRun("01m5w60pxynq08hyrxde3s1dyn", "", 1801, "spinoff", "running", "", "")
	worker := fakeProcProcess{pid: 1802, pgrp: 1802, session: 1800, comm: "fixture-worker", startTicks: 424}
	f.add(worker)
	fakeNodeRecord(t, f.home, run.ID, worker.pid, worker.startTicks)
	c.resourcesTaskfleet = func(context.Context) ([]nativeSpinoff, bool) { return []nativeSpinoff{run}, true }
	if c.resourceStopWorkerCheck(t.Context(), launch.id) {
		t.Fatal("offered target became a proved Taskfleet worker; still eligible")
	}
	const id = "11111111-2222-4333-8444-555555555555"
	if got := c.resourceStop(t.Context(), "owner", id, target).Result; got != "refused" {
		t.Fatalf("Taskfleet owns this process: %s", got)
	}
	worker.startTicks++
	f.add(worker)
	if !c.resourceStopWorkerCheck(t.Context(), launch.id) {
		t.Fatal("old Taskfleet record incorrectly owns the newer process")
	}
	c.resourcesTaskfleet = func(context.Context) ([]nativeSpinoff, bool) { return nil, false }
	if c.resourceStopWorkerCheck(t.Context(), launch.id) {
		t.Fatal("unreadable Taskfleet source allowed a write")
	}
}

func TestResourceStopTrust(t *testing.T) {
	c := &ConversationController{}
	call := func(path string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(http.MethodPost, "http://unix"+path, strings.NewReader(`{"operation_id":"11111111-2222-4333-8444-555555555555","target":"AAAAAAAAAAAAAAAAAAAAAAAAAA"}`))
		r.RequestURI = r.URL.RequestURI()
		r.Header.Set(resourceStopScopeHeader, strings.Repeat("a", 64))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		c.accountResourceStopHTTP(w, r)
		return w
	}
	if w := call(accountResourceStopPath); w.Code != http.StatusForbidden {
		t.Fatal(w.Code, w.Body)
	}
	c.trusted = func(*http.Request) bool { return true }
	if w := call(accountResourceStopPath + "?from=guest"); w.Code != http.StatusBadRequest {
		t.Fatal(w.Code, w.Body)
	}
	if w := call(accountResourceStopPath); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"result":"unknown"`) {
		t.Fatal(w.Code, w.Body)
	}
	guest := guestHandlerFor(c, c.trusted)
	for _, path := range []string{accountResourceStopPath, guestPrefix + ownershipTestID + "/resources/stop"} {
		w := httptest.NewRecorder()
		guest.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "http://unix"+path, nil))
		if w.Code != http.StatusNotFound {
			t.Fatalf("guest listener has a Stop route: %s (%d)", path, w.Code)
		}
	}
}

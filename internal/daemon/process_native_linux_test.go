//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"golang.org/x/sys/unix"
)

func TestResourceStopNativeJob(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("resource Stop is unavailable to root")
	}
	setpriv, err := exec.LookPath("setpriv")
	if err != nil {
		t.Skip("setpriv is required to exercise the shipped service's NoNewPrivileges boundary")
	}
	out, err := exec.CommandContext(t.Context(), setpriv, "--no-new-privs", nativeNodePath(t), "--test", "process-resource-job.test.mjs").CombinedOutput()
	if err != nil {
		t.Fatalf("native job stop: %v\n%s", err, out)
	}
}

// The real pinned Pi and real pi-processes, synthetic HOME/provider only. This
// exercises active-run socket queries, idle wake-up ordering, stop and clear.
func TestProcessPinnedPiBridgeAndWake(t *testing.T) {
	root, err := filepath.Abs("pi-device-test/node_modules")
	if err != nil {
		t.Fatal(err)
	}
	cli := filepath.Join(root, "@earendil-works/pi-coding-agent/dist/bundle/cli.js")
	core := filepath.Join(root, "@aliou/pi-processes/extensions/processes/index.ts")
	if _, err := os.Stat(core); err != nil {
		t.Skip("pinned process test dependencies not installed")
	}
	companion, _ := filepath.Abs("process-extension.mjs")
	home := t.TempDir()
	agent := filepath.Join(home, ".pi/agent")
	os.MkdirAll(agent, 0700)
	sentinel := filepath.Join(home, "release")
	childPID := filepath.Join(home, "child-pid")
	grandchildPID := filepath.Join(home, "grandchild-pid")
	var calls atomic.Int32
	wakeEntered, wakeRelease := make(chan struct{}, 1), make(chan struct{})

	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := calls.Add(1)
		w.Header().Set("Content-Type", "text/event-stream")
		if n == 1 || n == 4 || n == 6 {
			command := fmt.Sprintf("while [ ! -e %s ]; do sleep 0.02; done; printf 'fixture complete\\n'", sentinel)
			if n == 4 {
				command = "sleep 90"
			}
			if n == 6 {
				command = fmt.Sprintf(`(
trap 'wait "$gp"; exit 0' TERM
/bin/sleep 20 & gp=$!
printf '%%s\n' "$gp" > %s
wait "$gp"
) & cp=$!
trap 'wait "$cp"; exit 0' TERM
printf '%%s\n' "$cp" > %s
wait "$cp"`, grandchildPID, childPID)
			}
			command = "export TOKEN=synthetic-process-secret; " + command
			args, _ := json.Marshal(map[string]any{"action": "start", "name": "synthetic-build", "command": command, "notify": map[string]string{"onSuccess": "turn", "onFailure": "turn"}})
			tool := "process"
			if n == 1 {
				tool = "codemode"
				// The script is visible in the journal. Keep the fixture value out
				// of its source so the check below tests the nested arguments.
				input := strings.Replace(string(args), "synthetic-process-secret", `\u0073ynthetic-process-secret`, 1)
				args, _ = json.Marshal(map[string]string{"code": "await tools.process(" + input + ")"})
			}
			encoded, _ := json.Marshal(string(args))
			fmt.Fprintf(w, "data: {\"id\":\"s\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"fake\",\"choices\":[{\"index\":0,\"delta\":{\"role\":\"assistant\",\"tool_calls\":[{\"index\":0,\"id\":\"call%d\",\"type\":\"function\",\"function\":{\"name\":%q,\"arguments\":%s}}]},\"finish_reason\":null}]}\n\n", n, tool, encoded)
			fmt.Fprint(w, "data: {\"id\":\"s\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"fake\",\"choices\":[{\"index\":0,\"delta\":{},\"finish_reason\":\"tool_calls\"}]}\n\ndata: [DONE]\n\n")
			return
		}
		if n == 3 {
			wakeEntered <- struct{}{}
			select {
			case <-wakeRelease:
			case <-r.Context().Done():
				return
			}
		}
		fmt.Fprint(w, "data: {\"id\":\"s\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"fake\",\"choices\":[{\"index\":0,\"delta\":{\"role\":\"assistant\",\"content\":\"Fixture answer\"},\"finish_reason\":null}]}\n\ndata: {\"id\":\"s\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"fake\",\"choices\":[{\"index\":0,\"delta\":{},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n")
	}))
	defer provider.Close()
	defer func() {
		select {
		case <-wakeRelease:
		default:
			close(wakeRelease)
		}
	}()
	models := map[string]any{"providers": map[string]any{"fixture": map[string]any{"baseUrl": provider.URL + "/v1", "api": "openai-completions", "apiKey": "synthetic", "models": []any{map[string]string{"id": "fake", "name": "Fake"}}}}}
	b, _ := json.Marshal(models)
	os.WriteFile(filepath.Join(agent, "models.json"), b, 0600)
	owner, err := acquirePiOwnership(t.TempDir(), ownershipTestID)
	if err != nil {
		t.Fatal(err)
	}
	defer owner.release()
	workspace, err := os.Open(home)
	if err != nil {
		t.Fatal(err)
	}
	defer workspace.Close()
	node := nativeNodePath(t)
	prefix := []string{cli, "--provider", "fixture", "--model", "fake", "--tools", "+codemode", "--extension", core, "--extension", companion}
	setpriv, sandboxErr := exec.LookPath("setpriv")
	if sandboxErr == nil {
		prefix = append([]string{"--no-new-privs", node}, prefix...)
		node = setpriv
	}
	p, err := launchPiRPCCommand(node, prefix, home, home, []string{"PATH=/usr/bin:/bin"}, owner, workspace, "ws_example123")
	if err != nil {
		t.Fatal(err)
	}
	defer p.close()
	s := &conversation{id: ownershipTestID, rpc: p, state: "idle"}
	c := &ConversationController{sessions: map[string]*conversation{ownershipTestID: s}, journal: newEventJournal()}
	go c.drain(s)
	wait := func(label string, condition func() bool) {
		t.Helper()
		deadline := time.Now().Add(15 * time.Second)
		for time.Now().Before(deadline) {
			if condition() {
				return
			}
			time.Sleep(10 * time.Millisecond)
		}
		t.Fatalf("timed out %s (provider calls %d)", label, calls.Load())
	}
	inventory := func() processInventory {
		ctx, cancel := context.WithTimeout(context.Background(), time.Second)
		defer cancel()
		return p.inventory(ctx)
	}
	// An unavailable inventory is the bridge not answering in time (a starved
	// Pi under host load), which the product treats as transient: clients
	// resnapshot and poll. Facts are asserted on the first answer Pi gives.
	answered := func(label string) processInventory {
		t.Helper()
		var inv processInventory
		wait(label, func() bool { inv = inventory(); return inv.Availability == "available" })
		return inv
	}
	wait("companion ready", func() bool { return inventory().Availability == "available" })
	if ok, err := p.request("prompt", "Run the synthetic background build", 10*time.Second); err != nil || !ok {
		t.Fatalf("prompt %v %v", ok, err)
	}
	wait("first settlement", func() bool { c.mu.Lock(); defer c.mu.Unlock(); return s.settled && s.state == "idle" })
	inv := answered("inventory after first settlement")
	if len(inv.Processes) != 1 || inv.Processes[0].Wakes == nil || !*inv.Processes[0].Wakes {
		t.Fatalf("missing native notify join %+v", inv)
	}
	waiting := displayWaiting(inventoryWaiting(inv))
	if len(waiting) != 1 || waiting[0].StartedAt != inv.Processes[0].Start || waiting[0].Preview == "" || strings.Contains(waiting[0].Preview, "synthetic-process-secret") {
		t.Fatalf("missing or unsafe native background wait: %+v", waiting)
	}
	os.WriteFile(sentinel, []byte("done"), 0600)
	select {
	case <-wakeEntered:
	case <-time.After(15 * time.Second):
		t.Fatal("completion did not wake Pi")
	}
	// The provider call proves Pi started the wake turn, but drain reads Pi's
	// agent_start frame on its own goroutine. The call is held until
	// wakeRelease, so the run cannot settle before this observes it.
	wait("native wake active", func() bool { c.mu.Lock(); defer c.mu.Unlock(); return s.runActive && s.state == "accepted" })
	// Inventory queries do not prompt, steer or disturb the active model request.
	inv = answered("inventory during wake")
	if len(displayWaiting(inventoryWaiting(inv))) != 0 {
		t.Fatal("finished native process still shown as a wait")
	}
	if calls.Load() != 3 {
		t.Fatal("list disturbed run")
	}
	// The notification is projected at its message_end, a frame after
	// agent_start that Pi wrote before the held provider call; drain may not
	// have read it yet when the run is first seen active.
	journal := func() [][]byte {
		c.journal.mu.Lock()
		defer c.journal.mu.Unlock()
		return append([][]byte{}, c.journal.frames...)
	}
	wakeProjected := func(events [][]byte) bool {
		for _, event := range events {
			if strings.Contains(string(event), `"kind":"process.notification"`) && strings.Contains(string(event), `"delivery":"wake"`) {
				return true
			}
		}
		return false
	}
	wait("live wake delivery projected", func() bool { return wakeProjected(journal()) })
	events := journal()
	c.mu.Lock()
	diagnostics, _ := json.Marshal(s.events)
	c.mu.Unlock()
	if strings.Contains(string(diagnostics), "synthetic-process-secret") || strings.Contains(string(diagnostics), "stdoutFile") {
		t.Fatal("native status retained private process metadata")
	}
	for _, event := range events {
		if strings.Contains(string(event), "synthetic-process-secret") {
			t.Fatal("serialized Pi process argument leaked into journal")
		}
	}
	close(wakeRelease)
	wait("wake settlement", func() bool { c.mu.Lock(); defer c.mu.Unlock(); return s.settled && !s.runActive })
	if ok, err := p.request("prompt", "Start another synthetic background build", 10*time.Second); err != nil || !ok {
		t.Fatalf("second prompt %v %v", ok, err)
	}
	wait("second build", func() bool { inv = inventory(); return len(inv.Processes) == 2 })
	var running processRecord
	for _, record := range inv.Processes {
		if record.Status == "running" {
			running = record
		}
	}
	if running.ID == "" {
		t.Fatalf("no running native process %+v", inv)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	var stopped struct {
		Result string `json:"result"`
	}
	err = p.processRequest(ctx, map[string]any{"op": "stop", "id": running.ID, "token": running.Token, "force": false}, &stopped)
	if err != nil || stopped.Result != "killed" {
		t.Fatalf("stop %+v %v", stopped, err)
	}
	wait("native stop", func() bool {
		for _, r := range inventory().Processes {
			if r.ID == running.ID {
				return r.Status == "killed"
			}
		}
		return false
	})
	if err = p.processRequest(ctx, map[string]string{"op": "clear"}, nil); err != nil {
		t.Fatal(err)
	}
	if got := answered("inventory after clear"); len(got.Processes) != 0 {
		t.Fatal("clear did not remove native records", got)
	}
	if os.Geteuid() == 0 || sandboxErr != nil {
		t.Log("native resource Stop needs an unprivileged user and setpriv")
		return
	}
	if ok, err := p.request("prompt", "Start a harmless command with a child", 10*time.Second); err != nil || !ok {
		t.Fatalf("third prompt %v %v", ok, err)
	}
	var launch resourceStopLaunch
	var child, grandchild int
	wait("original process and both descendants", func() bool {
		b, _ := os.ReadFile(childPID)
		child, _ = strconv.Atoi(strings.TrimSpace(string(b)))
		b, _ = os.ReadFile(grandchildPID)
		grandchild, _ = strconv.Atoi(strings.TrimSpace(string(b)))
		if child <= 1 || grandchild <= 1 {
			return false
		}
		ctx, cancel := context.WithTimeout(t.Context(), time.Second)
		defer cancel()
		for _, id := range p.processLaunchIdentities(ctx) {
			if id.StopKey != "" && id.HasTicks && id.PID != child {
				launch = resourceStopLaunch{session: ownershipTestID, rpc: p, id: id}
				return true
			}
		}
		return false
	})
	wait("third settlement", func() bool { c.mu.Lock(); defer c.mu.Unlock(); return calls.Load() == 7 && s.settled && !s.runActive })
	var fds []unix.PollFd
	for _, pid := range []int{launch.id.PID, child, grandchild} {
		fd, err := unix.PidfdOpen(pid, 0)
		if err != nil {
			t.Fatal(err)
		}
		defer unix.Close(fd)
		fds = append(fds, unix.PollFd{Fd: int32(fd), Events: unix.POLLIN})
	}
	c.resourcesTaskfleet = func(context.Context) ([]nativeSpinoff, bool) { return nil, true }
	c.trusted = func(*http.Request) bool { return true }
	var target string
	wait("one Stop target on all three rows", func() bool {
		// The shared sweep also serves the census reporter. Only the mapped
		// own-work route issues Stop targets from that snapshot.
		request := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "http://unix"+accountResourcesPath, nil)
		request.RequestURI = request.URL.RequestURI()
		response := httptest.NewRecorder()
		c.accountResourcesHTTP(response, request)
		if response.Code == http.StatusServiceUnavailable {
			return false
		}
		var reply accountResourcesDaemonReply
		if response.Code != http.StatusOK || json.Unmarshal(response.Body.Bytes(), &reply) != nil {
			t.Fatalf("own-work reply: %d %s", response.Code, response.Body.String())
		}
		targets := make(map[int]string)
		for _, group := range reply.Groups {
			for _, row := range group.Processes {
				if row.StopTarget != nil {
					targets[row.PID] = *row.StopTarget
				}
			}
		}
		target = targets[child]
		return target != "" && target == targets[launch.id.PID] && target == targets[grandchild]
	})
	const id = "11111111-2222-4333-8444-555555555555"
	if result := c.resourceStop(t.Context(), "owner", id, target).Result; result != "pending" && result != "stopped" {
		t.Fatalf("native Stop: %s", result)
	}
	wait("native job exit receipt", func() bool {
		ctx, cancel := context.WithTimeout(t.Context(), time.Second)
		defer cancel()
		return c.resourceStopStatus(ctx, "owner", id).Result == "stopped"
	})
	if n, err := unix.Poll(fds, 0); n != len(fds) || err != nil {
		t.Fatalf("Stop left a member alive: %d of %d exited, %v", n, len(fds), err)
	}
	if result := c.resourceStop(t.Context(), "owner", id, target).Result; result != "stopped" {
		t.Fatal("cannot recover the original receipt", result)
	}
	files, _ := filepath.Glob(filepath.Join(agent, "sessions", "*", "*.jsonl"))
	var notices int
	for _, file := range files {
		data, _ := os.ReadFile(file)
		notices += strings.Count(string(data), `"customType":"oh-server-process-stop"`)
	}
	if notices != 1 || calls.Load() != 7 {
		t.Fatalf("Stop notice must reach native context once without a new turn: notices=%d, calls=%d", notices, calls.Load())
	}
}

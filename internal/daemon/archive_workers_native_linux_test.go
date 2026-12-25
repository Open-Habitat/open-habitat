//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"
)

// The real released Taskfleet binary launches one real shell worker that
// creates a real child worker; the archive then stops both through
// `run cancel --with-children`. Synthetic only: a scratch Git repository,
// fixture profiles and Taskfleet's user-manager test stub.
func TestArchiveStopsRealTaskfleetWorkerWithChild(t *testing.T) {
	bin := os.Getenv("OH_TEST_TASKFLEET_0360")
	stub := os.Getenv("OH_TEST_TASKFLEET_SYSTEMD_STUB")
	if bin == "" || stub == "" || os.Geteuid() == 0 {
		t.Skip("requires released Taskfleet 0.36.0 and its user-manager test stub, as a non-root UID")
	}
	for _, path := range []string{bin, stub} {
		if st, err := os.Stat(path); err != nil || !st.Mode().IsRegular() || st.Mode().Perm()&0111 == 0 {
			t.Fatalf("fixture executable %q: %v", path, err)
		}
	}
	h := newHeldHarness(t)
	for _, dir := range []string{filepath.Join(h.root, ".local", "bin"), filepath.Join(h.root, ".taskfleet")} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.Symlink(bin, filepath.Join(h.root, ".local", "bin", "taskfleet")); err != nil {
		t.Fatal(err)
	}
	repo := filepath.Join(h.root, "src", "proof")
	if err := os.MkdirAll(repo, 0700); err != nil {
		t.Fatal(err)
	}
	for _, args := range [][]string{
		{"init", "-q", "-b", "main", repo},
		{"-C", repo, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "--allow-empty", "-qm", "base"},
	} {
		if out, err := exec.Command("/usr/bin/git", args...).CombinedOutput(); err != nil {
			t.Fatalf("git %v: %v %s", args, err, out)
		}
	}
	resolver := filepath.Join(h.root, "resolver")
	if err := os.WriteFile(resolver, []byte("#!/bin/sh\ncat >/dev/null\nprintf '%s\\n' '{\"model\":\"fixture/worker\",\"args\":[\"--provider\",\"fixture\",\"--model\",\"fixture/worker\"]}'\n"), 0700); err != nil {
		t.Fatal(err)
	}
	childScript := filepath.Join(h.root, "child.sh")
	if err := os.WriteFile(childScript, []byte("#!/bin/sh\nexec /bin/sleep 300\n"), 0700); err != nil {
		t.Fatal(err)
	}
	rootScript := filepath.Join(h.root, "root.sh")
	rootBody := fmt.Sprintf(`#!/bin/sh
export HOME=%q TASKFLEET_HOME=%q TASKFLEET_MODEL_RESOLVER=%q PATH=/usr/bin:/bin
unset TASKFLEET_CREATOR_SESSION
while ! %q run show --current --output json >/dev/null 2>&1; do /bin/sleep 0.05; done
%q run create --kind spinoff --profile child --title 'Real child' --headless --worker-launch direct --source-repo %q --source-branch main --task child --json > "$PWD/create-child.json" 2> "$PWD/create-child.err"
exec /bin/sleep 300
`, h.root, filepath.Join(h.root, ".taskfleet"), resolver, bin, bin, repo)
	if err := os.WriteFile(rootScript, []byte(rootBody), 0700); err != nil {
		t.Fatal(err)
	}
	config := fmt.Sprintf(`[profiles.root]
description='root'
capability='fast'
residency='local'
agents=[{harness='pi',command=[%q,'--model','fixture/requested','--provider=fixture'],telemetry='worker-v1'}]
[profiles.child]
description='child'
capability='fast'
residency='local'
agents=[{harness='pi',command=[%q,'--model','fixture/requested','--provider=fixture'],telemetry='worker-v1'}]
[profile]
default='root'
`, rootScript, childScript)
	if err := os.WriteFile(filepath.Join(h.root, ".taskfleet", "config.toml"), []byte(config), 0600); err != nil {
		t.Fatal(err)
	}
	runtime, err := os.MkdirTemp("", "tfr-")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(runtime) })

	c, stop := h.daemon()
	defer stop()
	id := h.idleConversation(c, "Palkkaa juuri")
	env := []string{
		"HOME=" + h.root, "TASKFLEET_HOME=" + filepath.Join(h.root, ".taskfleet"), "TMPDIR=" + h.root,
		"PATH=/usr/bin:/bin", "LANG=C", "TASKFLEET_LOG=off", "GIT_CONFIG_NOSYSTEM=1",
		"SYSTEMD_RUN_BIN=" + stub, "XDG_RUNTIME_DIR=" + runtime, "TASKFLEET_MODEL_RESOLVER=" + resolver,
		"TASKFLEET_CREATOR_SESSION=pi:" + id,
	}
	taskfleet := func(ctx context.Context, args ...string) ([]byte, error) {
		cmd := exec.CommandContext(ctx, bin, args...)
		cmd.Dir = repo
		cmd.Env = env
		return cmd.Output()
	}
	data := func(args ...string) map[string]any {
		t.Helper()
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()
		b, err := taskfleet(ctx, append(args, "--json")...)
		if err != nil {
			t.Fatalf("taskfleet %v: %v %s", args, err, b)
		}
		var reply struct {
			Data map[string]any `json:"data"`
		}
		if err := json.Unmarshal(b, &reply); err != nil || reply.Data == nil {
			t.Fatalf("taskfleet %v: %v %s", args, err, b)
		}
		return reply.Data
	}
	rootObj := data("run", "create", "--kind", "spinoff", "--profile", "root", "--title", "Real root", "--headless", "--worker-launch", "direct", "--source-repo", repo, "--source-branch", "main", "--task", "root")
	rootID, _ := rootObj["run_id"].(string)
	if !taskfleetIDPattern.MatchString(rootID) {
		t.Fatalf("root create: %v", rootObj)
	}
	var childID string
	t.Cleanup(func() {
		cancelRun := func(id string) {
			ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
			defer cancel()
			_, _ = taskfleet(ctx, "run", "cancel", id, "--with-children", "--json")
		}
		cancelRun(rootID)
		if childID != "" {
			cancelRun(childID)
		}
		// Stop only this fixture's own tmux server and worker processes.
		sockets, _ := filepath.Glob(filepath.Join(runtime, "taskfleet", "*.sock"))
		for _, socket := range sockets {
			_ = exec.Command("/usr/bin/tmux", "-S", socket, "kill-server").Run()
		}
		for _, runID := range []string{rootID, childID} {
			if runID == "" {
				continue
			}
			ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
			pid, ok := taskfleetAgentPID(ctx, bin, env, repo, runID)
			cancel()
			if ok {
				killFixturePID(pid, h.root)
			}
		}
	})
	deadline := time.Now().Add(25 * time.Second)
	for {
		listed := data("run", "list")
		runs, _ := listed["runs"].([]any)
		for _, raw := range runs {
			row, _ := raw.(map[string]any)
			if row["title"] == "Real child" {
				if created, _ := row["created_by_run_id"].(string); created == rootID {
					childID, _ = row["run_id"].(string)
				}
			}
		}
		if childID != "" {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("root worker did not create its linked child: %v", listed)
		}
		time.Sleep(100 * time.Millisecond)
	}
	rootPID, rootOK := taskfleetAgentPID(t.Context(), bin, env, repo, rootID)
	childPID, childOK := taskfleetAgentPID(t.Context(), bin, env, repo, childID)
	if !rootOK || !childOK || rootPID <= 1 || childPID <= 1 {
		t.Fatalf("fixture worker pids: root=%d(%v) child=%d(%v)", rootPID, rootOK, childPID, childOK)
	}

	refused := h.archiveWorkerAttempt(c, id, nil, nil, false)
	code, details := archiveRefusal(t, refused.Body.String())
	workers := archiveWorkerWires(t, details, "workers")
	if refused.Code != 409 || code != "worker_stop_required" || len(workers) != 1 ||
		workers[0]["run_id"] != rootID || workers[0]["title"] != "Real root" || workers[0]["started_workers"] != float64(1) {
		t.Fatalf("real worker question: %d %s", refused.Code, refused.Body.String())
	}
	if !h.live(c, id) {
		t.Fatal("refused real archive stopped Pi")
	}
	for _, pid := range []int{rootPID, childPID} {
		if err := syscall.Kill(pid, 0); err != nil {
			t.Fatalf("refused archive stopped worker pid %d: %v", pid, err)
		}
	}

	agreed := h.archiveWorkerAttempt(c, id, nil, []archiveWorkerStop{{RunID: rootID, Round: 0}}, false)
	if agreed.Code != 200 || !strings.Contains(agreed.Body.String(), `"title":"Real root"`) || !strings.Contains(agreed.Body.String(), `"title":"Real child"`) {
		t.Fatalf("real archive stop: %d %s", agreed.Code, agreed.Body.String())
	}
	listed := data("run", "list")
	for _, raw := range listed["runs"].([]any) {
		row := raw.(map[string]any)
		if row["run_id"] == rootID || row["run_id"] == childID {
			if row["status"] != "cancelled" {
				t.Fatalf("real run %v was not cancelled: %v", row["run_id"], row)
			}
		}
	}
	for _, pid := range []int{rootPID, childPID} {
		wait := time.Now().Add(8 * time.Second)
		for {
			if err := syscall.Kill(pid, 0); err == syscall.ESRCH {
				break
			}
			if time.Now().After(wait) {
				t.Fatalf("real worker pid %d still alive after archive", pid)
			}
			time.Sleep(50 * time.Millisecond)
		}
	}
	if h.live(c, id) {
		t.Fatal("archived conversation kept its Pi")
	}
}

// killFixturePID stops only a process whose working directory is still inside
// this test's own temporary home, never a reused PID elsewhere.
func killFixturePID(pid int, root string) {
	if pid <= 1 {
		return
	}
	cwd, err := os.Readlink(fmt.Sprintf("/proc/%d/cwd", pid))
	if err != nil {
		return
	}
	root, err = filepath.EvalSymlinks(root)
	if err != nil {
		return
	}
	if cwd == root || strings.HasPrefix(cwd, root+string(os.PathSeparator)) {
		_ = syscall.Kill(pid, syscall.SIGKILL)
	}
}

func taskfleetAgentPID(ctx context.Context, bin string, env []string, repo, runID string) (int, bool) {
	cmd := exec.CommandContext(ctx, bin, "node", "show", runID, "n-0001", "--json")
	cmd.Dir = repo
	cmd.Env = env
	b, err := cmd.Output()
	if err != nil {
		return 0, false
	}
	var reply struct {
		Data struct {
			PID *float64 `json:"agent_pid"`
		} `json:"data"`
	}
	if json.Unmarshal(b, &reply) != nil || reply.Data.PID == nil {
		return 0, false
	}
	return int(*reply.Data.PID), true
}

//go:build linux

package host

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"syscall"
	"testing"
	"time"
)

// Run the actual Habitat owner and staged per-home gate against the router
// from the published v0.1.22 core and the rebuilt core. No provider, real
// account home or host selector is used. Each mode checks the released router's actual reply.
func TestTaskfleetUpgradeFiveNative(t *testing.T) {
	old, owner := os.Getenv("OH_TEST_TASKFLEET_0291"), os.Getenv("OH_TEST_TASKFLEET_OWNER")
	next := os.Getenv("OH_TEST_TASKFLEET_0360")
	previousRouter := os.Getenv("OH_TEST_TASKFLEET_0340")
	if old == "" || next == "" || owner == "" || os.Geteuid() == 0 {
		t.Skip("requires released 0.29.1 and 0.36.0 routers and the built product, as a non-root fixture UID")
	}
	if previousRouter == "" {
		t.Fatal("OH_TEST_TASKFLEET_0340 must name the released previous router for the admission preflight")
	}
	testTaskfleetUpgradeFiveNative(t, old, owner, previousRouter, "0.34.0", next, "0.36.0")
}

func TestTaskfleetUpgradeFiveRouterNative(t *testing.T) {
	previousRouter, next := os.Getenv("OH_TEST_TASKFLEET_0360"), os.Getenv("OH_TEST_TASKFLEET_0370")
	if previousRouter == "" || next == "" || os.Geteuid() == 0 {
		t.Skip("requires released 0.36.0 and 0.37.0 routers as a non-root fixture UID")
	}
	testTaskfleetUpgradeFiveNative(t, "", "", previousRouter, "0.36.0", next, "0.37.0")
}

func testTaskfleetUpgradeFiveNative(t *testing.T, old, owner, previousRouter, previousVersion, next, nextVersion string) {
	sum := func(path string) string {
		b, e := os.ReadFile(path)
		if e != nil {
			t.Fatal(e)
		}
		return fmt.Sprintf("%x", sha256.Sum256(b))
	}
	var plan taskfleetUpgradePlan
	if old != "" {
		plan = taskfleetUpgradePlan{Cutover: TaskfleetCutover{1, "isolated-5", "staged-per-home-v2", sum(old), sum(next)}, Legacy: old, Router: next, Owner: owner}
	}
	for _, v := range []struct{ path, version string }{{old, "0.29.1"}, {previousRouter, previousVersion}, {next, nextVersion}} {
		if v.path == "" {
			continue
		}
		t.Logf("Taskfleet %s executable %s", v.version, sum(v.path))
		cmd := exec.CommandContext(t.Context(), v.path, "version", "--json")
		home := t.TempDir()
		cmd.Env = []string{"HOME=" + home, "TASKFLEET_HOME=" + filepath.Join(home, ".taskfleet")}
		if b, e := cmd.Output(); e != nil || !qualifiedTaskfleetProbe(b, v.version) {
			t.Fatalf("actual version: %s (%v)", b, e)
		}
	}
	for _, tc := range []struct {
		name                               string
		live, waiting, recover, routerOnly bool
	}{
		{name: "fresh"}, {name: "unpartitioned"}, {name: "quiescent"}, {name: "live", live: true},
		{name: "waiting", waiting: true}, {name: "waiting-without-supervisor", waiting: true},
		{name: "recover", live: true, waiting: true, recover: true},
		{name: "router-fresh", routerOnly: true}, {name: "router-quiescent", routerOnly: true},
		{name: "router-live", routerOnly: true, live: true}, {name: "router-waiting", routerOnly: true, waiting: true},
		{name: "router-waiting-without-supervisor", routerOnly: true, waiting: true},
	} {
		if old == "" && !tc.routerOnly {
			continue
		}
		t.Run(tc.name, func(t *testing.T) {
			// Taskfleet's user sockets need short paths. The caller supplies a
			// private scratch TMPDIR; keep this directory below that root.
			home, e := os.MkdirTemp("", "tf5-")
			if e != nil {
				t.Fatal(e)
			}
			t.Cleanup(func() { _ = os.RemoveAll(home) })
			root := filepath.Join(home, ".taskfleet")
			createFile := func(path, contents string, mode os.FileMode) {
				t.Helper()
				if e := os.WriteFile(path, []byte(contents), mode); e != nil {
					t.Fatal(e)
				}
			}
			ctx, cancel := context.WithTimeout(t.Context(), 45*time.Second)
			defer cancel()
			pathValue := "/usr/bin:/bin"
			if workmux := os.Getenv("OH_TEST_TASKFLEET_WORKMUX"); workmux != "" {
				pathValue = filepath.Dir(workmux) + ":" + pathValue
			}
			command := func(ctx context.Context, path string, args ...string) *exec.Cmd {
				cmd := exec.CommandContext(ctx, path, args...)
				cmd.Dir = home
				cmd.Env = []string{"HOME=" + home, "TASKFLEET_HOME=" + root, "PATH=" + pathValue, "LANG=C", "TMUX_TMPDIR=" + home, "GIT_CONFIG_NOSYSTEM=1"}
				return cmd
			}
			invoke := func(path string, args ...string) []byte {
				t.Helper()
				b, e := command(ctx, path, args...).CombinedOutput()
				if e != nil {
					t.Fatalf("%s %v: %v: %s", filepath.Base(path), args, e, b)
				}
				return b
			}
			data := func(path string, args ...string) map[string]any {
				t.Helper()
				var reply struct{ Data map[string]any }
				if e := json.Unmarshal(invoke(path, append(args, "--json")...), &reply); e != nil {
					t.Fatal(e)
				}
				return reply.Data
			}
			var gate []byte
			run := func(ctx context.Context, _ upgradeUser, path string, args ...string) ([]byte, []byte, error) {
				var stdout, stderr bytes.Buffer
				cmd := command(ctx, path, args...)
				cmd.Stdout, cmd.Stderr = &stdout, &stderr
				e := cmd.Run()
				if args[2] == "taskfleet-home-gate" && e == nil {
					gate = bytes.Clone(stdout.Bytes())
				}
				if e != nil {
					t.Logf("%s: %v: %s", args[2], e, stderr.Bytes())
				}
				return stdout.Bytes(), stderr.Bytes(), e
			}
			step := func(p taskfleetUpgradePlan) taskfleetHomeOutcome {
				return stageTaskfleetHome(ctx, p, upgradeUser{Name: "fixture"}, run)
			}
			assertActivated := func(p taskfleetUpgradePlan) {
				t.Helper()
				if got := step(p); got.Status != "activated" {
					t.Fatalf("gate: %+v; reply: %s", got, gate)
				}
			}
			assertRouterHomeReady := func(want bool) {
				t.Helper()
				b, e := command(ctx, "/bin/sh", "-c", taskfleetRouterHomeProbe, "fixture-probe", previousRouter).Output()
				if got := e == nil && taskfleetRouterHomeReady(b, previousVersion); got != want {
					t.Fatalf("read-only router readiness = %t, want %t; err=%v reply=%s", got, want, e, b)
				}
			}
			proveFiveCreation := func() {
				t.Helper()
				id := data(next, "run", "create", "--kind", "spinoff", "--skip-materialize", "--title", "native")["run_id"].(string)
				if _, e := os.Stat(filepath.Join(root, "formats/5/records", id, "manifest.json")); e != nil {
					t.Fatal(e)
				}
			}
			if tc.name == "router-fresh" {
				assertRouterHomeReady(true)
				if _, e := os.Lstat(root); !os.IsNotExist(e) {
					t.Fatalf("read-only router probe touched the fresh home: %v", e)
				}
				data(next, "run", "init-isolated")
				proveFiveCreation()
				return
			}
			if tc.name == "fresh" {
				assertRouterHomeReady(true)
				if _, e := os.Lstat(root); !os.IsNotExist(e) {
					t.Fatalf("read-only router probe created or could not inspect the home: %v", e)
				}
				assertActivated(plan)
				assertActivated(plan)
				assertRouterHomeReady(true)
				return
			}
			if tc.name == "unpartitioned" {
				three := os.Getenv("OH_TEST_TASKFLEET_0281")
				if three == "" {
					t.Skip("requires the released schema-3 writer")
				}
				data(three, "run", "create", "--kind", "spinoff", "--skip-materialize", "--title", "unpartitioned")
				if got := step(plan); got.Status != "pending" || got.Reason != "upgrade_empty_home_required" {
					t.Fatalf("unpartitioned home bypassed the staged edge: %+v", got)
				}
				return
			}
			p := plan
			fixtureWriter := old
			if tc.routerOnly {
				fixtureWriter = previousRouter
			}
			three := os.Getenv("OH_TEST_TASKFLEET_0281")
			var legacyID string
			if tc.name == "live" && three != "" {
				p.ThreeSHA = sum(three)
				legacyID = data(three, "run", "create", "--kind", "spinoff", "--skip-materialize", "--title", "earlier-writer")["run_id"].(string)
				invoke(old, "run", "upgrade-lock", "--json", "--allow-live-runs", "--target-state-schema", "4", "--legacy-predecessor", three, "--predecessor-sha256", p.ThreeSHA, "--", "/usr/bin/true")
			} else {
				data(fixtureWriter, "run", "init-isolated")
			}
			marker := filepath.Join(root, ".worker-admission-inhibited")
			if tc.name == "quiescent" {
				assertRouterHomeReady(false)
				// An interrupted predecessor gate is not our recoverable marker.
				createFile(marker, `{"version":1,"continuation":{},"launcher_sha256":{}}`, 0600)
				if got := step(plan); got.Status != "pending" || got.Reason != "upgrade_recovery_unconfirmed" {
					t.Fatalf("unrelated inhibit: %+v", got)
				}
				if e := os.Remove(marker); e != nil {
					t.Fatal(e)
				} // fixture owns this marker
			}
			var liveID, residentID string
			if tc.live || tc.waiting {
				repo := filepath.Join(home, "repo")
				git := func(args ...string) { t.Helper(); invoke("/usr/bin/git", append([]string{"-C", repo}, args...)...) }
				if e := os.Mkdir(repo, 0700); e != nil {
					t.Fatal(e)
				}
				git("init", "-q", "-b", "main")
				git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-q", "--allow-empty", "-m", "base")
				worker := filepath.Join(home, "agent")
				reportFile := filepath.Join(home, "worker-report.json")
				createFile(reportFile, `{"success":true,"summary":"old worker finished"}`, 0600)
				createFile(worker, fmt.Sprintf("#!/bin/sh\nwhile [ ! -f \"$PWD/finish\" ]; do [ ! -f \"$PWD/exit\" ] || exit 0; /bin/sleep .1; done\n%q node report \"$TASKFLEET_RUN_ID\" n-0001 --from-file %q --json > \"$PWD/report.log\" 2>&1 || exit 1\nexit 0\n", fixtureWriter, reportFile), 0700)
				createFile(filepath.Join(root, "config.toml"), fmt.Sprintf("[profiles.fixture]\ndescription='fixture'\ncapability='fast'\nresidency='local'\nagents=[{harness='pi',command=[%q],telemetry='worker-v1'}]\n[profile]\ndefault='fixture'\n", worker), 0600)
				create := func(title string, extra ...string) map[string]any {
					args := []string{"run", "create", "--kind", "spinoff", "--headless", "--worker-launch", "direct", "--source-repo", repo, "--source-branch", "main", "--title", title, "--task", title}
					return data(fixtureWriter, append(args, extra...)...)
				}
				stop := func(id string) {
					cleanupCtx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
					defer cancel()
					_ = command(cleanupCtx, fixtureWriter, "run", "cancel", id, "--json").Run()
				}
				if tc.live {
					liveID = create("live")["run_id"].(string)
					defer stop(liveID)
				}
				if tc.waiting {
					resident := create("resident", "--resident", "--name", "resident")
					residentID = resident["run_id"].(string)
					defer stop(residentID)
					data(fixtureWriter, "node", "round-report", residentID, "--summary", "waiting for another round")
					createFile(filepath.Join(resident["worktree_path"].(string), "exit"), "", 0600)
					deadline := time.Now().Add(8 * time.Second)
					for {
						r := data(fixtureWriter, "run", "show", residentID)["resident"].(map[string]any)
						if r["round_state"] == "waiting" && r["worker_running"] == false {
							break
						}
						if time.Now().After(deadline) {
							t.Fatalf("resident did not settle: %+v", r)
						}
						time.Sleep(50 * time.Millisecond)
					}
					if strings.HasSuffix(tc.name, "waiting-without-supervisor") {
						supervisor := func() map[string]any {
							return data(fixtureWriter, "run", "show", residentID)["supervisor"].(map[string]any)
						}
						pid := int(supervisor()["pid"].(float64))
						if err := syscall.Kill(pid, syscall.SIGTERM); err != nil {
							t.Fatal(err)
						}
						for supervisor()["alive"] == true {
							if time.Now().After(deadline) {
								t.Fatal("fixture supervisor did not exit")
							}
							time.Sleep(50 * time.Millisecond)
						}
					}
				}
			}
			finishLiveWorker := func() {
				t.Helper()
				if liveID == "" {
					return
				}
				show := data(next, "run", "show", liveID)
				worktree, _ := show["worktree_path"].(string)
				createFile(filepath.Join(worktree, "finish"), "", 0600)
				deadline := time.Now().Add(15 * time.Second)
				for {
					current := data(next, "run", "show", liveID)
					report, _ := current["report"].(map[string]any)
					if current["status"] == "done" && report["summary"] == "old worker finished" {
						return
					}
					if time.Now().After(deadline) {
						t.Fatalf("old worker did not end normally with its report: %+v", current)
					}
					time.Sleep(50 * time.Millisecond)
				}
			}
			if tc.routerOnly {
				assertRouterHomeReady(true)
				oldID := data(previousRouter, "run", "create", "--kind", "spinoff", "--skip-materialize", "--title", "old")["run_id"].(string)
				for _, id := range []string{oldID, liveID, residentID} {
					if id == "" {
						continue
					}
					before := data(previousRouter, "run", "show", id)
					after := data(next, "run", "show", id)
					dir, _ := after["run_root"].(string)
					if dir != "formats/5/records/"+id || before["run_root"] != dir || before["status"] != after["status"] {
						t.Fatalf("lost previous router's schema-5 run: %+v", after)
					}
					oldSupervisor, _ := before["supervisor"].(map[string]any)
					newSupervisor, _ := after["supervisor"].(map[string]any)
					if id == residentID {
						oldHelper, _ := before["resident"].(map[string]any)
						newHelper, _ := after["resident"].(map[string]any)
						if newHelper["round_state"] != "waiting" || newHelper["worker_running"] != false ||
							!reflect.DeepEqual(oldHelper, newHelper) {
							t.Fatalf("changed predecessor helper: before=%+v after=%+v", oldHelper, newHelper)
						}
					}
					if oldSupervisor["pid"] != newSupervisor["pid"] || oldSupervisor["state"] != newSupervisor["state"] ||
						(id == liveID && newSupervisor["alive"] != true) {
						t.Fatalf("changed predecessor supervision for %s", tc.name)
					}
				}
				finishLiveWorker()
				proveFiveCreation()
				return
			}
			if tc.recover {
				fault := filepath.Join(home, "fail-once")
				createFile(fault, "", 0600)
				p.Owner = filepath.Join(home, "owner")
				createFile(p.Owner, fmt.Sprintf("#!/bin/sh\n%q \"$@\" || exit $?\nif [ \"$2\" = commit ] && [ -f %q ]; then exit 1; fi\n", owner, fault), 0700)
				if got := step(p); got.Status != "pending" || got.Reason != "upgrade_command_failed" {
					t.Fatalf("interrupted gate: %+v", got)
				}
				if _, e := os.Stat(marker); e != nil {
					t.Fatal(e)
				}
				if e := os.Remove(fault); e != nil {
					t.Fatal(e)
				}
			}
			assertActivated(p)
			assertRouterHomeReady(true)
			if tc.name == "quiescent" {
				admitted := filepath.Join(root, "formats", "5", ".habitat-admitted")
				if e := os.Rename(admitted, admitted+".bak"); e != nil {
					t.Fatal(e)
				}
				assertRouterHomeReady(false)
				if e := os.Rename(admitted+".bak", admitted); e != nil {
					t.Fatal(e)
				}
				createFile(marker, "fixture inhibit", 0600)
				assertRouterHomeReady(false)
				if b, e := os.ReadFile(marker); e != nil || string(b) != "fixture inhibit" {
					t.Fatalf("read-only router probe changed the inhibit: %q, %v", b, e)
				}
				if e := os.Remove(marker); e != nil {
					t.Fatal(e)
				}
			}
			if !qualifiedTaskfleetGateReply(gate, "isolated-5") {
				t.Fatalf("real gate reply: %s", gate)
			}
			var reply struct {
				Data struct {
					Quiescent bool `json:"quiescent"`
					Recovered bool `json:"recovered"`
					Live      []struct {
						ID string `json:"run_id"`
					} `json:"accepted_live_runs"`
					Waiting []struct {
						ID      string `json:"run_id"`
						PID     *int   `json:"supervisor_pid"`
						Stopped bool   `json:"supervisor_stopped"`
					} `json:"waiting_residents"`
				}
			}
			if e := json.Unmarshal(gate, &reply); e != nil {
				t.Fatal(e)
			}
			r := reply.Data
			var accepted, want []string
			for _, v := range r.Live {
				accepted = append(accepted, v.ID)
			}
			for _, id := range []string{liveID, legacyID} {
				if id != "" {
					want = append(want, id)
				}
			}
			slices.Sort(accepted)
			slices.Sort(want)
			if r.Quiescent == tc.live || r.Recovered != tc.recover || !slices.Equal(accepted, want) || (tc.waiting && (len(r.Waiting) != 1 || r.Waiting[0].ID != residentID || r.Waiting[0].Stopped)) {
				t.Fatalf("wrong gate evidence: %s", gate)
			}
			if tc.waiting && (r.Waiting[0].PID == nil) != (tc.name == "waiting-without-supervisor") {
				t.Fatalf("wrong waiting supervisor evidence: %s", gate)
			}
			if legacyID != "" {
				if b := invoke(next, "run", "show", legacyID, "--json"); !strings.Contains(string(b), "runs/"+legacyID) {
					t.Fatalf("lost the retained schema-3 run: %s", b)
				}
			}
			gate = nil
			assertActivated(p)
			if string(gate) != "already_activated\n" {
				t.Fatalf("repeat re-surveyed: %q", gate)
			}
			if tc.name == "quiescent" {
				id := data(previousRouter, "run", "create", "--kind", "spinoff", "--skip-materialize", "--title", "previous-router")["run_id"].(string)
				if b := invoke(next, "run", "show", id, "--json"); !strings.Contains(string(b), "formats/5/records/"+id) {
					t.Fatalf("new router cannot read the previous router's schema-5 run: %s", b)
				}
			}
			proveFiveCreation()
			finishLiveWorker()
			late := data(old, "run", "create", "--kind", "spinoff", "--skip-materialize", "--title", "late-four")["run_id"].(string)
			for _, id := range []string{liveID, residentID, late} {
				if id == "" {
					continue
				}
				if b := invoke(next, "run", "show", id, "--json"); !strings.Contains(string(b), "formats/4/records") {
					t.Fatalf("lost predecessor run: %s", b)
				}
			}
		})
	}
}

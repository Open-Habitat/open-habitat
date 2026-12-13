//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

const eligibleWorkerModel = "anthropic/claude-opus-5-5"
const restrictedWorkerModel = "kimi-coding/example"

func workerTestRuntime(t *testing.T) (transport.Config, *core.PiRuntimeConfig, string) {
	t.Helper()
	p, home := piFixture(t)
	t.Setenv("PI_CODING_AGENT_DIR", "")
	root := filepath.Join(home, "src", "project")
	if err := os.MkdirAll(root, 0700); err != nil {
		t.Fatal(err)
	}
	workerTestFile(t, filepath.Join(home, ".pi", "agent", "auth.json"), `{"anthropic":{"type":"api_key","key":"synthetic-only"}}`, 0600)
	return transport.Config{Home: home, UID: os.Geteuid(), Provider: "local", Subject: "synthetic"}, &core.PiRuntimeConfig{Node: p.Node, Entry: p.Entry, Manifest: p.Manifest}, root
}

func workerTestFile(t *testing.T, path, text string, mode os.FileMode) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(text), mode); err != nil {
		t.Fatal(err)
	}
}

func TestWorkerModelResolver(t *testing.T) {
	cfg, runtime, root := workerTestRuntime(t)
	t.Chdir(root)
	req := workerModelRequest{SchemaVersion: 1, Harness: "pi", Profile: "default", Executable: "pi", Args: []string{}, LaunchDir: root, Interaction: "autonomous"}
	resolve := func(args ...string) workerModelReply {
		t.Helper()
		req.Args = append([]string{}, args...)
		var out bytes.Buffer
		b, _ := json.Marshal(req)
		if err := resolveWorkerModelWire(context.Background(), cfg, bytes.NewReader(b), &out, func() (*core.PiRuntimeConfig, error) { return runtime, nil }); err != nil {
			t.Fatal(err)
		}
		var reply workerModelReply
		if err := json.Unmarshal(out.Bytes(), &reply); err != nil {
			t.Fatal(err)
		}
		return reply
	}
	settings := filepath.Join(cfg.Home, ".pi", "agent", "settings.json")
	workerTestFile(t, settings, `{"defaultProvider":"kimi-coding","defaultModel":"example"}`, 0600)
	writeWorkspace := func(choice *piStartupChoice) {
		t.Helper()
		id := workspaceID(cfg, Workspace{Name: "project"})
		if _, err := applyPreferences(cfg.Home, preferencesWrite{Language: new("fi"), WorkspaceModel: &workspaceModelChange{id: id, choice: choice}}); err != nil {
			t.Fatal(err)
		}
	}
	writeWorkspace(&piStartupChoice{Provider: "anthropic", Model: "claude-opus-5-5", Thinking: "medium"})
	if got := resolve(); got.Model != eligibleWorkerModel || !slices.Equal(got.Args, []string{"--provider", "anthropic", "--model", eligibleWorkerModel, "--thinking", "medium"}) {
		t.Fatalf("workspace selection: %+v", got)
	}
	if got := resolve("--model", restrictedWorkerModel); got.Code != ScheduleModelInteractiveOnly || !strings.Contains(got.Message, restrictedWorkerModel+" käy vain keskusteluihin") {
		t.Fatalf("explicit refusal takes precedence: %+v", got)
	}
	writeWorkspace(nil)
	if got := resolve(); got.Code != ScheduleModelInteractiveOnly {
		t.Fatalf("native restricted default: %+v", got)
	}
	if got := resolve("--name", "example worker", "--provider", "anthropic", "--model", "claude-opus-5-5"); got.Model != eligibleWorkerModel || !slices.Equal(got.Args, []string{"--name", "example worker", "--provider", "anthropic", "--model", eligibleWorkerModel}) {
		t.Fatalf("explicit eligible model preserves other args: %+v", got)
	}
	workerTestFile(t, settings, `{"defaultProvider":"anthropic","defaultModel":"claude-opus-5-5"}`, 0600)
	if got := resolve(); got.Model != eligibleWorkerModel {
		t.Fatalf("native eligible default: %+v", got)
	}
	projectSettings := filepath.Join(root, ".pi", "settings.json")
	workerTestFile(t, projectSettings, `{"defaultProvider":"kimi-coding","defaultModel":"example"}`, 0600)
	if got := resolve("--approve"); got.Code != ScheduleModelInteractiveOnly {
		t.Fatalf("native choice with explicit project trust: %+v", got)
	}
	if got := resolve("--no-approve"); got.Model != eligibleWorkerModel {
		t.Fatalf("native choice with explicit distrust: %+v", got)
	}
	if got := resolve(); got.Code != "worker_model_required" {
		t.Fatalf("trust-dependent native choice must not guess: %+v", got)
	}
	if err := os.Remove(projectSettings); err != nil {
		t.Fatal(err)
	}
	for _, args := range [][]string{{"--model", "anthropic/no-such-model"}, {"--", "--model", eligibleWorkerModel}, {"--agent-dir", cfg.Home}, {"--models", "anthropic/*"}} {
		if got := resolve(args...); got.Code != "worker_model_required" || got.Model != "" {
			t.Fatalf("unresolved %v: %+v", args, got)
		}
	}
	workerTestFile(t, settings, `{}`, 0600)
	if got := resolve(); got.Code != "worker_model_required" {
		t.Fatalf("ambiguous native default: %+v", got)
	}
	const sessionID = "11111111-1111-4111-8111-111111111111"
	session := filepath.Join(cfg.Home, "worker.jsonl")
	workerTestFile(t, session, `{"type":"session","version":3,"id":"`+sessionID+`","cwd":`+strconvQuote(root)+`}`+"\n"+`{"type":"model_change","id":"abcd1234","parentId":null,"provider":"kimi-coding","modelId":"example"}`+"\n", 0600)
	if err := json.Unmarshal([]byte(`{"harness":"pi","session_id":"`+sessionID+`","path":`+strconvQuote(session)+`}`), &req.Resume); err != nil {
		t.Fatal(err)
	}
	if got := resolve("--model", eligibleWorkerModel); got.Code != ScheduleModelInteractiveOnly {
		t.Fatalf("resident's recorded model, not its original argv, must be checked: %+v", got)
	}
}

func TestWorkerModelPinRoundTripsProviderPrefixedID(t *testing.T) {
	const id = "anthropic/example"
	choice := scheduleModelChoice{Provider: "anthropic", Model: id}
	if got := workerExplicitChoice(choice.Provider, choice.pair()); got.Provider != choice.Provider || got.Model != id {
		t.Fatalf("subsequent pre-launch check would rewrite pinned model ID: %+v", got)
	}
}

func TestClaudeWorkerChecksNativeGatewayWithoutRewritingSelection(t *testing.T) {
	home, cwd := t.TempDir(), t.TempDir()
	t.Setenv("ANTHROPIC_BASE_URL", "")
	t.Setenv("CLAUDE_CONFIG_DIR", "")
	unresolved := workerModelReply{Code: "worker_model_required"}
	req := workerModelRequest{Harness: "claude", Executable: "claude", Args: []string{"--model", "sonnet", "--permission-mode", "plan"}}
	managed := t.TempDir()
	warnings := 0
	resolve := func() workerModelReply {
		return resolveClaudeWorkerModel(home, cwd, managed, req, unresolved, func() { warnings++ })
	}
	if got := resolve(); got.Model != "anthropic/sonnet" || !slices.Equal(got.Args, req.Args) {
		t.Fatalf("native Claude should keep its alias and profile argv: %+v", got)
	}
	workerTestFile(t, filepath.Join(cwd, ".claude", "settings.json"), `{"env":{"ANTHROPIC_BASE_URL":"https://api.kimi.com/anthropic"}}`, 0600)
	if got := resolve(); got.Code != ScheduleModelInteractiveOnly || !strings.Contains(got.Message, "kimi-coding/sonnet") {
		t.Fatalf("Claude-compatible chat-only route not refused: %+v", got)
	}
	req.Args = []string{"--setting-sources", "user"}
	if got := resolve(); got.Model != "anthropic/default" {
		t.Fatalf("excluded project source should not count: %+v", got)
	}
	t.Setenv("ANTHROPIC_BASE_URL", "https://gateway.example.invalid")
	if got := resolve(); got.Model != "claude-gateway/default" || warnings != 1 {
		t.Fatalf("an unregistered gateway is not a registered chat-only route: %+v", got)
	}
}

// The pinned Taskfleet creates a real worktree and supervisor, with isolated
// state and a private tmux socket. The fake Pi records the actual launch argv;
// real Pi's pinned, offline model helper makes the admission decision.
func TestWorkerModelPinnedTaskfleet(t *testing.T) {
	if os.Getenv("OH_WORKER_MODEL_TEST_CHILD") == "1" {
		cfg := transport.Config{Home: os.Getenv("HOME"), UID: os.Geteuid(), Provider: "local", Subject: "synthetic"}
		err := resolveWorkerModelWire(context.Background(), cfg, os.Stdin, os.Stdout, func() (*core.PiRuntimeConfig, error) {
			return &core.PiRuntimeConfig{Node: os.Getenv("OH_WORKER_TEST_NODE"), Entry: os.Getenv("OH_WORKER_TEST_ENTRY"), Manifest: os.Getenv("OH_WORKER_TEST_MANIFEST")}, nil
		})
		if err != nil {
			os.Exit(1)
		}
		os.Exit(0)
	}
	bin := os.Getenv("OH_TASKFLEET_TEST_BIN_DIR")
	if bin == "" {
		t.Skip("OH_TASKFLEET_TEST_BIN_DIR names the built core agent-bin directory")
	}
	cfg, runtime, root := workerTestRuntime(t)
	ctx, cancel := context.WithTimeout(context.Background(), 70*time.Second)
	defer cancel()
	home := cfg.Home
	// Taskfleet 0.27 uses its own systemd-backed socket; the private runtime
	// directory keeps the test's socket away from any developer session.
	tmuxDir, err := os.MkdirTemp("", "tfr-")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(tmuxDir) })
	if err := os.Symlink(fmt.Sprintf("/run/user/%d/bus", os.Geteuid()), filepath.Join(tmuxDir, "bus")); err != nil {
		t.Fatal(err)
	}
	resolve := filepath.Join(home, "resolver")
	pi := filepath.Join(home, "pi")
	marker := filepath.Join(home, "worker-argv")
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	workerTestFile(t, resolve, "#!/bin/sh\nexec '"+exe+"' -test.run '^TestWorkerModelPinnedTaskfleet$'\n", 0700)
	workerTestFile(t, pi, "#!/bin/sh\nprintf '%s\\n' \"$@\" > '"+marker+"'\nexec sleep 60\n", 0700)
	env := []string{"HOME=" + home, "SHELL=/bin/bash", "PATH=" + home + ":" + bin + ":/usr/bin:/bin", "XDG_RUNTIME_DIR=" + tmuxDir,
		"TASKFLEET_HOME=" + filepath.Join(home, "state"), "TASKFLEET_MODEL_RESOLVER=" + resolve,
		"OH_WORKER_MODEL_TEST_CHILD=1", "OH_WORKER_TEST_NODE=" + runtime.Node, "OH_WORKER_TEST_ENTRY=" + runtime.Entry, "OH_WORKER_TEST_MANIFEST=" + runtime.Manifest,
		"TASKFLEET_CREATOR_SESSION=pi:11111111-1111-4111-8111-111111111111", "GORACE=atexit_sleep_ms=0"}
	cmd := func(ctx context.Context, exe string, argv ...string) *exec.Cmd {
		c := exec.CommandContext(ctx, exe, argv...)
		c.Env, c.Dir, c.WaitDelay = env, root, time.Second
		return c
	}
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		sockets, _ := filepath.Glob(filepath.Join(tmuxDir, "taskfleet", "tmux-*.sock"))
		for _, socket := range sockets {
			_ = cmd(ctx, "tmux", "-N", "-S", socket, "kill-server").Run()
		}
	})
	for _, argv := range [][]string{{"init", "-b", "main"}, {"-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "--allow-empty", "-m", "initial"}} {
		if b, err := cmd(ctx, "git", argv...).CombinedOutput(); err != nil {
			t.Fatalf("git: %v: %s", err, b)
		}
	}
	tf := filepath.Join(bin, "taskfleet")
	if b, err := cmd(ctx, tf, "version").Output(); err != nil || !bytes.Contains(b, []byte(`"version":"0.27.0"`)) {
		t.Fatalf("expected the released pinned Taskfleet: %v: %s", err, b)
	}
	workspace := workspaceID(cfg, Workspace{Name: "project"})
	if _, err := applyPreferences(home, preferencesWrite{WorkspaceModel: &workspaceModelChange{id: workspace, choice: &piStartupChoice{Provider: "kimi-coding", Model: "example", Thinking: "off"}}}); err != nil {
		t.Fatal(err)
	}
	create := func(model string) ([]byte, []byte, error) {
		args := []string{"run", "create", "--kind", "spinoff", "--title", "Worker fixture", "--task", "Observe fixture only.", "--source-branch", "main", "--headless", "--no-hooks", "--agent-startup-timeout", "15", "--json"}
		if model != "" {
			args = append(args, "--model-fallback", model)
		}
		c := cmd(ctx, tf, args...)
		var stderr bytes.Buffer
		c.Stderr = &stderr
		b, err := c.Output()
		return b, stderr.Bytes(), err
	}
	_, refusal, err := create("")
	var rejected struct {
		Error struct {
			Code    string `json:"code"`
			Details struct {
				ID string `json:"run_id"`
			} `json:"details"`
		} `json:"error"`
	}
	if err == nil || json.Unmarshal(refusal, &rejected) != nil || rejected.Error.Code != ScheduleModelInteractiveOnly || !taskfleetIDPattern.MatchString(rejected.Error.Details.ID) {
		t.Fatalf("restricted create must refuse before launch: %v %s", err, refusal)
	}
	if _, err := os.Stat(marker); !os.IsNotExist(err) {
		t.Fatalf("restricted worker was started: %v", err)
	}
	var show struct {
		Data nativeSpinoff `json:"data"`
	}
	if b, err := cmd(ctx, tf, "run", "show", rejected.Error.Details.ID, "--json").Output(); err != nil || json.Unmarshal(b, &show) != nil || !show.Data.refusedBeforeWorker() {
		t.Fatalf("Taskfleet retains the refusal without a worker row: %v %s", err, b)
	}
	out, stderr, err := create(eligibleWorkerModel)
	var started struct {
		Data struct {
			ID         string `json:"run_id"`
			Supervisor int    `json:"supervisor"`
		} `json:"data"`
	}
	if err != nil || json.Unmarshal(out, &started) != nil || !taskfleetIDPattern.MatchString(started.Data.ID) {
		t.Fatalf("eligible create: %v %s %s", err, out, stderr)
	}
	supervisorFD, pidErr := unix.PidfdOpen(started.Data.Supervisor, 0)
	defer func() {
		ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
		defer cancel()
		if b, err := cmd(ctx, tf, "run", "cancel", started.Data.ID, "--json").CombinedOutput(); err != nil {
			t.Errorf("cancel synthetic worker: %v %s", err, b)
		}
		if pidErr == nil {
			defer unix.Close(supervisorFD)
			// Cancel records the outcome before the supervisor finishes writing.
			// Wait for that exact process before the test removes its state.
			if n, err := unix.Poll([]unix.PollFd{{Fd: int32(supervisorFD), Events: unix.POLLIN}}, 12000); err != nil || n != 1 {
				t.Errorf("synthetic supervisor did not finish cleanup: %v", err)
			}
		}
	}()
	if pidErr != nil {
		t.Fatal(pidErr)
	}
	argv, err := os.ReadFile(marker)
	if err != nil || !strings.Contains(string(argv), "--provider\nanthropic\n--model\n"+eligibleWorkerModel+"\n") {
		t.Fatalf("eligible worker did not launch with the concrete pair: %v %s", err, argv)
	}
}

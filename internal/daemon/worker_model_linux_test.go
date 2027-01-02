//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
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

const deterministicWorkerCatalog = `{"schema_version":1,"catalog_status":"native_cached","models":[` +
	`{"provider":"anthropic","id":"claude-opus-5-5","name":"Synthetic eligible","thinking_levels":["medium"]},` +
	`{"provider":"kimi-coding","id":"example","name":"Synthetic restricted","thinking_levels":["medium"]}]}`

// workerCatalogNode short-circuits the native helper's optional catalog lookup
// so a loaded host cannot turn the fixture's catalog into an empty suggestion
// list. Every other action still reaches the pinned Pi fixture.
func workerCatalogNode(t *testing.T, delegate, response string) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "node")
	body := "#!/bin/sh\nfind_action() { while [ $# -gt 3 ]; do shift; done; printf '%s' \"$1\"; }\n" +
		"if [ \"$(find_action \"$@\")\" = worker-catalog ]; then\n"
	if response == "" {
		body += "  exit 1\n"
	} else {
		catalog := filepath.Join(t.TempDir(), "catalog.json")
		workerTestFile(t, catalog, response, 0600)
		body += "  cat '" + catalog + "'\n  exit 0\n"
	}
	body += "fi\nexec '" + delegate + "' \"$@\"\n"
	workerTestFile(t, path, body, 0700)
	return path
}

func TestWorkerModelResolver(t *testing.T) {
	cfg, runtime, root := workerTestRuntime(t)
	runtime.Node = workerCatalogNode(t, runtime.Node, deterministicWorkerCatalog)
	t.Chdir(root)
	req := workerModelRequest{SchemaVersion: 1, Harness: "pi", Profile: "default", Executable: "pi", Args: []string{}, LaunchDir: root, Interaction: "autonomous"}
	rules := noSiteRules
	resolve := func(args ...string) workerModelReply {
		t.Helper()
		req.Args = append([]string{}, args...)
		var out bytes.Buffer
		b, _ := json.Marshal(req)
		if err := resolveWorkerModelWire(context.Background(), cfg, bytes.NewReader(b), &out, func() (*core.PiRuntimeConfig, error) { return runtime, nil }, rules); err != nil {
			t.Fatal(err)
		}
		var reply workerModelReply
		if err := json.Unmarshal(out.Bytes(), &reply); err != nil {
			t.Fatal(err)
		}
		return reply
	}
	assertRefusal := func(got workerModelReply, source string) {
		t.Helper()
		if got.Code != ScheduleModelInteractiveOnly || !strings.Contains(got.Message, restrictedWorkerModel+" käy vain keskusteluihin") || !strings.Contains(got.Message, "uutta idempotenssiavainta") ||
			got.Detail == nil || got.Detail.Provider+"/"+got.Detail.Model != restrictedWorkerModel || got.Detail.Source != source || got.Detail.Reason != "chat_only" ||
			!slices.Contains(got.Detail.Alternatives, eligibleWorkerModel) || slices.Contains(got.Detail.Alternatives, restrictedWorkerModel) {
			t.Fatalf("expected structured %s refusal: %+v (detail %+v)", source, got, got.Detail)
		}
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
	assertRefusal(resolve("--provider", "kimi-coding", "--model", "example"), "profile")
	assertRefusal(resolve("--model", restrictedWorkerModel), "profile_or_explicit")
	writeWorkspace(&piStartupChoice{Provider: "kimi-coding", Model: "example", Thinking: "medium"})
	assertRefusal(resolve(), "workspace_default")
	writeWorkspace(nil)
	if got := resolve("--name", "example worker", "--provider", "anthropic", "--model", "claude-opus-5-5"); got.Model != eligibleWorkerModel || !slices.Equal(got.Args, []string{"--name", "example worker", "--provider", "anthropic", "--model", eligibleWorkerModel}) {
		t.Fatalf("explicit eligible model preserves other args: %+v", got)
	}
	for _, args := range [][]string{{"--model", "anthropic/no-such-model"}, {"--", "--model", eligibleWorkerModel}, {"--agent-dir", cfg.Home}, {"--models", "anthropic/*"}} {
		if got := resolve(args...); got.Code != "worker_model_required" || got.Model != "" {
			t.Fatalf("unresolved %v: %+v", args, got)
		}
	}
	workerTestFile(t, settings, `{}`, 0600)
	const sessionID = "11111111-1111-4111-8111-111111111111"
	session := filepath.Join(cfg.Home, "worker.jsonl")
	workerTestFile(t, session, `{"type":"session","version":3,"id":"`+sessionID+`","cwd":`+strconvQuote(root)+`}`+"\n"+`{"type":"model_change","id":"abcd1234","parentId":null,"provider":"kimi-coding","modelId":"example"}`+"\n", 0600)
	if err := json.Unmarshal([]byte(`{"harness":"pi","session_id":"`+sessionID+`","path":`+strconvQuote(session)+`}`), &req.Resume); err != nil {
		t.Fatal(err)
	}
	// A resident's recorded model, not its original argv, must be checked.
	assertRefusal(resolve("--model", eligibleWorkerModel), "explicit")
}

func TestWorkerModelResolverNativeDefaults(t *testing.T) {
	cfg, runtime, root := workerTestRuntime(t)
	runtime.Node = workerCatalogNode(t, runtime.Node, deterministicWorkerCatalog)
	t.Chdir(root)
	req := workerModelRequest{SchemaVersion: 1, Harness: "pi", Profile: "default", Executable: "pi", Args: []string{}, LaunchDir: root, Interaction: "autonomous"}
	resolve := func(args ...string) workerModelReply {
		t.Helper()
		req.Args = append([]string{}, args...)
		var out bytes.Buffer
		b, _ := json.Marshal(req)
		if err := resolveWorkerModelWire(context.Background(), cfg, bytes.NewReader(b), &out, func() (*core.PiRuntimeConfig, error) { return runtime, nil }, noSiteRules); err != nil {
			t.Fatal(err)
		}
		var reply workerModelReply
		if err := json.Unmarshal(out.Bytes(), &reply); err != nil {
			t.Fatal(err)
		}
		return reply
	}
	assertRefusal := func(got workerModelReply, source string) {
		t.Helper()
		if got.Code != ScheduleModelInteractiveOnly || !strings.Contains(got.Message, restrictedWorkerModel+" käy vain keskusteluihin") || !strings.Contains(got.Message, "uutta idempotenssiavainta") ||
			got.Detail == nil || got.Detail.Provider+"/"+got.Detail.Model != restrictedWorkerModel || got.Detail.Source != source || got.Detail.Reason != "chat_only" ||
			!slices.Contains(got.Detail.Alternatives, eligibleWorkerModel) || slices.Contains(got.Detail.Alternatives, restrictedWorkerModel) {
			t.Fatalf("expected structured %s refusal: %+v (detail %+v)", source, got, got.Detail)
		}
	}
	settings := filepath.Join(cfg.Home, ".pi", "agent", "settings.json")
	workerTestFile(t, settings, `{"defaultProvider":"kimi-coding","defaultModel":"example"}`, 0600)
	id := workspaceID(cfg, Workspace{Name: "project"})
	if _, err := applyPreferences(cfg.Home, preferencesWrite{Language: new("fi"), WorkspaceModel: &workspaceModelChange{id: id, choice: nil}}); err != nil {
		t.Fatal(err)
	}
	assertRefusal(resolve(), "person_default")
	workerTestFile(t, settings, `{"defaultProvider":"anthropic","defaultModel":"claude-opus-5-5"}`, 0600)
	if got := resolve(); got.Model != eligibleWorkerModel {
		t.Fatalf("native eligible default: %+v", got)
	}
	projectSettings := filepath.Join(root, ".pi", "settings.json")
	workerTestFile(t, projectSettings, `{"defaultProvider":"kimi-coding","defaultModel":"example"}`, 0600)
	assertRefusal(resolve("--approve"), "workspace_default")
	if got := resolve("--no-approve"); got.Model != eligibleWorkerModel {
		t.Fatalf("native choice with explicit distrust: %+v", got)
	}
	if got := resolve(); got.Code != "worker_model_required" {
		t.Fatalf("trust-dependent native choice must not guess: %+v", got)
	}
	if err := os.Remove(projectSettings); err != nil {
		t.Fatal(err)
	}
	workerTestFile(t, settings, `{}`, 0600)
	if got := resolve(); got.Code != "worker_model_required" {
		t.Fatalf("ambiguous native default: %+v", got)
	}
}

func TestWorkerModelResolverKeepsRefusalWithoutCatalog(t *testing.T) {
	for name, response := range map[string]string{
		"unavailable": `{"schema_version":1,"catalog_status":"unavailable","models":[]}`,
		"failed read": "",
	} {
		t.Run(name, func(t *testing.T) {
			cfg, runtime, root := workerTestRuntime(t)
			runtime.Node = workerCatalogNode(t, runtime.Node, response)
			t.Chdir(root)
			writeWorkspace := func() {
				t.Helper()
				id := workspaceID(cfg, Workspace{Name: "project"})
				if _, err := applyPreferences(cfg.Home, preferencesWrite{Language: new("fi"), WorkspaceModel: &workspaceModelChange{id: id, choice: &piStartupChoice{Provider: "kimi-coding", Model: "example", Thinking: "medium"}}}); err != nil {
					t.Fatal(err)
				}
			}
			writeWorkspace()
			req := workerModelRequest{SchemaVersion: 1, Harness: "pi", Profile: "default", Executable: "pi", Args: []string{}, LaunchDir: root, Interaction: "autonomous"}
			b, _ := json.Marshal(req)
			var out bytes.Buffer
			if err := resolveWorkerModelWire(context.Background(), cfg, bytes.NewReader(b), &out, func() (*core.PiRuntimeConfig, error) { return runtime, nil }, noSiteRules); err != nil {
				t.Fatal(err)
			}
			var reply workerModelReply
			if err := json.Unmarshal(out.Bytes(), &reply); err != nil {
				t.Fatal(err)
			}
			if reply.Code != ScheduleModelInteractiveOnly || !strings.Contains(reply.Message, restrictedWorkerModel+" käy vain keskusteluihin") ||
				reply.Detail == nil || reply.Detail.Provider+"/"+reply.Detail.Model != restrictedWorkerModel ||
				reply.Detail.Source != "workspace_default" || reply.Detail.Reason != "chat_only" ||
				reply.Detail.Alternatives == nil || len(reply.Detail.Alternatives) != 0 {
				t.Fatalf("unavailable catalog changed the refusal: %+v (detail %+v)", reply, reply.Detail)
			}
		})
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
	limits := siterules.Unlimited()
	resolve := func() workerModelReply {
		return resolveClaudeWorkerModel(home, cwd, managed, req, unresolved, func() { warnings++ }, limits)
	}
	if got := resolve(); got.Model != "anthropic/sonnet" || !slices.Equal(got.Args, req.Args) {
		t.Fatalf("native Claude should keep its alias and profile argv: %+v", got)
	}
	workerTestFile(t, filepath.Join(cwd, ".claude", "settings.json"), `{"env":{"ANTHROPIC_BASE_URL":"https://api.kimi.com/anthropic"}}`, 0600)
	if got := resolve(); got.Code != ScheduleModelInteractiveOnly || !strings.Contains(got.Message, "kimi-coding/sonnet") ||
		got.Detail == nil || got.Detail.Source != "gateway" || got.Detail.Alternatives == nil || len(got.Detail.Alternatives) != 0 {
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
		}, noSiteRules)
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
	// Taskfleet uses its own systemd-backed socket; the private runtime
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
	finishRound := filepath.Join(home, "finish-round")
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	workerTestFile(t, resolve, "#!/bin/sh\nexec '"+exe+"' -test.run '^TestWorkerModelPinnedTaskfleet$'\n", 0700)
	workerTestFile(t, pi, "#!/bin/sh\nprintf '%s\\n' \"$@\" > '"+marker+".next' && mv '"+marker+".next' '"+marker+"' || exit 1\nfor i in $(seq 1 800); do [ ! -f '"+finishRound+"' ] || exit 0; sleep 0.1; done\nexit 1\n", 0700)
	guard := filepath.Join(filepath.Dir(bin), "taskfleet", "bin")
	env := []string{"HOME=" + home, "SHELL=/bin/bash", "PATH=" + guard + ":" + home + ":" + bin + ":/usr/bin:/bin", "XDG_RUNTIME_DIR=" + tmuxDir,
		"TASKFLEET_MODEL_RESOLVER=" + resolve,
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
	tf := filepath.Join(guard, "taskfleet")
	state := filepath.Join(home, ".taskfleet", "formats", "5")
	const records = "records"
	if b, err := cmd(ctx, tf, "version", "--json").CombinedOutput(); err != nil || !bytes.Contains(bytes.Join(bytes.Fields(b), nil), []byte(`"version":"0.37.0"`)) {
		t.Fatalf("expected the released pinned Taskfleet: %v: %s", err, b)
	}
	workspace := workspaceID(cfg, Workspace{Name: "project"})
	if _, err := applyPreferences(home, preferencesWrite{WorkspaceModel: &workspaceModelChange{id: workspace, choice: &piStartupChoice{Provider: "kimi-coding", Model: "example", Thinking: "medium"}}}); err != nil {
		t.Fatal(err)
	}
	create := func(model, key string) ([]byte, []byte, error) {
		args := []string{"run", "create", "--kind", "spinoff", "--title", "Worker fixture", "--task", "Observe fixture only.", "--source-branch", "main", "--headless", "--no-hooks", "--agent-startup-timeout", "15", "--idempotency-key", key, "--json"}
		if model != "" {
			args = append(args, "--model-fallback", model, "--resident", "--name", "synthetic-helper")
		}
		c := cmd(ctx, tf, args...)
		var stderr bytes.Buffer
		c.Stderr = &stderr
		b, err := c.Output()
		return b, stderr.Bytes(), err
	}
	_, refusal, err := create("", "synthetic-initial")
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
	assertRetained := func(id, kind string) {
		t.Helper()
		var show struct {
			Data nativeSpinoff `json:"data"`
		}
		b, err := cmd(ctx, tf, "run", "show", id, "--json").Output()
		if err != nil || json.Unmarshal(b, &show) != nil || !show.Data.refusedBeforeWorker() {
			t.Fatalf("Taskfleet retains the refusal without a worker row: %v %s", err, b)
		}
		fact := show.Data.browserRefusals().Current
		// Taskfleet must keep the refusal and the fresh-key instruction even
		// when the resolver's optional alternatives lookup runs out of time.
		if fact == nil || fact.Launch.Kind != kind || fact.Detail.Source != "workspace_default" ||
			fact.Detail.Provider+"/"+fact.Detail.Model != restrictedWorkerModel || !strings.Contains(fact.Message, "new idempotency key") {
			t.Fatalf("Taskfleet did not retain the structured %s refusal: %s", kind, b)
		}
	}
	refusedID := rejected.Error.Details.ID
	assertRetained(refusedID, "create")
	out, stderr, err := create(eligibleWorkerModel, "choice-worker-refusal-"+refusedID+"-create-0")
	var started struct {
		Data struct {
			ID         string `json:"run_id"`
			Supervisor int    `json:"supervisor"`
		} `json:"data"`
	}
	if err != nil || json.Unmarshal(out, &started) != nil || !taskfleetIDPattern.MatchString(started.Data.ID) || started.Data.ID == refusedID {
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
			deadline := time.Now().Add(12 * time.Second)
			fds := []unix.PollFd{{Fd: int32(supervisorFD), Events: unix.POLLIN}}
			for {
				remaining := time.Until(deadline)
				if remaining <= 0 {
					t.Error("synthetic supervisor did not finish cleanup")
					break
				}
				n, err := unix.Poll(fds, int((remaining+time.Millisecond-1)/time.Millisecond))
				if errors.Is(err, unix.EINTR) {
					continue
				}
				if err != nil || n != 1 || fds[0].Revents&unix.POLLIN == 0 {
					t.Errorf("synthetic supervisor cleanup: %d ready, revents %#x, %v", n, fds[0].Revents, err)
				}
				break
			}
		}
	}()
	if pidErr != nil {
		t.Fatal(pidErr)
	}
	// Taskfleet returns the launch, not completion of the fake Pi's write.
	// The rename publishes the complete argv, so only absence is retried.
	argv, err := os.ReadFile(marker)
	for errors.Is(err, os.ErrNotExist) && ctx.Err() == nil {
		time.Sleep(10 * time.Millisecond)
		argv, err = os.ReadFile(marker)
	}
	if err != nil || !strings.Contains(string(argv), "--provider\nanthropic\n--model\n"+eligibleWorkerModel+"\n") {
		t.Fatalf("eligible worker did not launch with the concrete pair: %v %s", err, argv)
	}
	child := cmd(ctx, tf, "run", "create", "--kind", "spinoff", "--title", "Child fixture", "--task", "Observe fixture only.",
		"--source-branch", "main", "--headless", "--no-hooks", "--parent-run-id", started.Data.ID, "--parent-node-id", "n-0001", "--idempotency-key", "synthetic-child", "--json")
	child.Env = slices.DeleteFunc(slices.Clone(child.Env), func(value string) bool { return strings.HasPrefix(value, "TASKFLEET_MODEL_RESOLVER=") })
	b, err := child.CombinedOutput()
	if err == nil || json.Unmarshal(b, &rejected) != nil || rejected.Error.Code != ScheduleModelInteractiveOnly || rejected.Error.Details.ID == started.Data.ID {
		t.Fatalf("child must inherit the resolver and refuse before launch: %v %s", err, b)
	}
	assertRetained(rejected.Error.Details.ID, "child")

	// The next round observes the native session's model, not the original
	// workspace settings or the concrete model pinned to its first launch.
	id := started.Data.ID
	paths, err := filepath.Glob(filepath.Join(state, ".stage", "pi-sessions", id, "pi-session-*.jsonl"))
	if err != nil || len(paths) != 1 {
		t.Fatalf("expected the synthetic worker's native session: %v %v", paths, err)
	}
	appendModelChange := func(entry string) {
		t.Helper()
		f, err := os.OpenFile(paths[0], os.O_WRONLY|os.O_APPEND, 0600)
		if err != nil {
			t.Fatal(err)
		}
		_, err = f.WriteString(entry + "\n")
		closeErr := f.Close()
		if err != nil || closeErr != nil {
			t.Fatalf("record fixture model: %v %v", err, closeErr)
		}
	}
	appendModelChange(`{"type":"model_change","id":"a011ce01","parentId":null,"provider":"kimi-coding","modelId":"example"}`)
	if b, err := cmd(ctx, tf, "node", "round-report", id, "--summary", "First round done", "--json").CombinedOutput(); err != nil {
		t.Fatalf("report the initial round: %v %s", err, b)
	}
	workerTestFile(t, finishRound, "", 0600)
	exitDeadline := time.Now().Add(15 * time.Second)
	for {
		node, err := os.ReadFile(filepath.Join(state, records, id, "nodes", "n-0001.json"))
		var state struct {
			WorkerExit *struct{} `json:"worker_exit"`
		}
		if err == nil && json.Unmarshal(node, &state) == nil && state.WorkerExit != nil {
			break
		}
		if time.Now().After(exitDeadline) {
			t.Fatalf("initial round exit not observed: %v %s", err, node)
		}
		time.Sleep(50 * time.Millisecond)
	}
	b, err = cmd(ctx, tf, "run", "message", id, "Begin the next round", "--json").CombinedOutput()
	if err == nil || json.Unmarshal(b, &rejected) != nil || rejected.Error.Code != ScheduleModelInteractiveOnly {
		t.Fatalf("resident round must refuse the native session model: %v %s", err, b)
	}
	var show struct {
		Data nativeSpinoff `json:"data"`
	}
	b, err = cmd(ctx, tf, "run", "show", id, "--json").Output()
	if err != nil || json.Unmarshal(b, &show) != nil {
		t.Fatalf("read refusal after first round: %v %s", err, b)
	}
	facts := show.Data.browserRefusals()
	if facts.Current == nil || facts.Current.Launch.Kind != "resume" || facts.Current.Launch.Round != 2 || facts.Current.Detail.Source != "explicit" ||
		facts.Current.Detail.Provider+"/"+facts.Current.Detail.Model != restrictedWorkerModel || len(facts.History) != 1 || show.Data.Manifest.Model != eligibleWorkerModel {
		t.Fatalf("resident refusal lost its occurrence or predecessor: %s", b)
	}

	appendModelChange(`{"type":"model_change","id":"a011ce02","parentId":"a011ce01","provider":"anthropic","modelId":"claude-opus-5-5"}`)
	if err := os.Remove(finishRound); err != nil {
		t.Fatal(err)
	}
	if b, err := cmd(ctx, tf, "run", "message", id, "Retry the next round", "--json").CombinedOutput(); err != nil {
		t.Fatalf("retry with the eligible native model: %v %s", err, b)
	}
	show.Data = nativeSpinoff{}
	b, err = cmd(ctx, tf, "run", "show", id, "--json").Output()
	if err != nil || json.Unmarshal(b, &show) != nil {
		t.Fatalf("read refusal history after successful retry: %v %s", err, b)
	}
	retained := show.Data.browserRefusals()
	if retained.Current != nil || len(retained.History) != 1 || retained.History[0].At != facts.Current.At || retained.History[0].Detail.Model != facts.Current.Detail.Model {
		t.Fatalf("successful retry must clear the current refusal but keep its history: %s", b)
	}
}

// Taskfleet names the lifecycle of a run in its own words; the resolver must
// know each of them, or no such run starts.
func TestWorkerModelRequestWire(t *testing.T) {
	valid := map[string]any{"schema_version": 1, "harness": "claude", "profile": "reviewer", "executable": "claude", "args": []string{"--model", "private-value"}, "launch_dir": "/synthetic", "interaction": "autonomous", "resume_session": nil}
	with := func(key string, value any) []byte {
		req := maps.Clone(valid)
		req[key] = value
		b, err := json.Marshal(req)
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	for _, interaction := range []string{"autonomous", "explicit-interactive", "interactive"} {
		if _, problem := decodeWorkerModelRequest(with("interaction", interaction)); problem != "" {
			t.Errorf("%s refused: %s", interaction, problem)
		}
	}
	for key, value := range map[string]any{"schema_version": 2, "harness": "", "profile": "", "executable": "", "args": nil, "launch_dir": "relative", "interaction": "private-value"} {
		if _, problem := decodeWorkerModelRequest(with(key, value)); problem != key {
			t.Errorf("%s: problem %q", key, problem)
		}
	}
	var out bytes.Buffer
	if err := resolveWorkerModelWire(context.Background(), transport.Config{}, bytes.NewReader(with("interaction", "private-value")), &out, nil, nil); err != nil {
		t.Fatal(err)
	}
	if got := out.String(); !strings.Contains(got, `"code":"invalid_model_request"`) || !strings.Contains(got, "(interaction)") || strings.Contains(got, "private-value") {
		t.Fatal(got)
	}
}

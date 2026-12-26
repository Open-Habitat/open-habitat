//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/experimental"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func sideTestSession(t *testing.T, home string) (string, string) {
	t.Helper()
	cwd := filepath.Join(home, "src", "proj")
	if err := os.MkdirAll(filepath.Join(home, ".pi", "agent", "sessions", "--synthetic--"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(cwd, 0700); err != nil {
		t.Fatal(err)
	}
	id := "11111111-1111-4111-8111-111111111111"
	path := filepath.Join(home, ".pi", "agent", "sessions", "--synthetic--", "2026-01-01T00-00-00-000Z_"+id+".jsonl")
	lines := []string{
		`{"type":"session","version":3,"id":"` + id + `","timestamp":"2026-01-01T00:00:00Z","cwd":"` + cwd + `"}`,
		`{"type":"model_change","id":"m1","parentId":null,"timestamp":"2026-01-01T00:00:00Z","provider":"fixture","modelId":"fake"}`,
		`{"type":"thinking_level_change","id":"t1","parentId":"m1","timestamp":"2026-01-01T00:00:00Z","thinkingLevel":"high"}`,
		`{"type":"message","id":"u1","parentId":"t1","timestamp":"2026-01-01T00:00:01Z","message":{"role":"user","content":[{"type":"text","text":"First question"}]}}`,
		`{"type":"message","id":"a1","parentId":"u1","timestamp":"2026-01-01T00:00:02Z","message":{"role":"assistant","content":[{"type":"text","text":"First finished answer."}],"stopReason":"stop","provider":"fixture","model":"fake"}}`,
		`{"type":"message","id":"u2","parentId":"a1","timestamp":"2026-01-01T00:00:03Z","message":{"role":"user","content":[{"type":"text","text":"Running question"}]}}`,
		`{"type":"message","id":"a2","parentId":"u2","timestamp":"2026-01-01T00:00:04Z","message":{"role":"assistant","content":[{"type":"text","text":"partial tool work"}],"stopReason":"toolUse","provider":"fixture","model":"fake"}}`,
	}
	if err := os.WriteFile(path, []byte(strings.Join(lines, "\n")+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	return id, path
}

func TestWriteSideAnswerCopyKeepsLastFinishedAnswer(t *testing.T) {
	home := t.TempDir()
	_, path := sideTestSession(t, home)
	before, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	dest := filepath.Join(t.TempDir(), "copy.jsonl")
	meta, err := writeSideAnswerCopy(path, dest, "22222222-2222-4222-8222-222222222222", filepath.Join(home, "src", "proj"), os.Geteuid())
	if err != nil {
		t.Fatal(err)
	}
	if meta.provider != "fixture" || meta.model != "fake" || meta.thinking != "high" {
		t.Fatalf("copy meta: %+v", meta)
	}
	after, err := os.ReadFile(path)
	if err != nil || !bytes.Equal(before, after) {
		t.Fatalf("original session changed: %v", err)
	}
	raw, err := os.ReadFile(dest)
	if err != nil {
		t.Fatal(err)
	}
	var entries []map[string]any
	for _, line := range strings.Split(strings.TrimSpace(string(raw)), "\n") {
		var e map[string]any
		if err := json.Unmarshal([]byte(line), &e); err != nil {
			t.Fatalf("copy line %q: %v", line, err)
		}
		entries = append(entries, e)
	}
	if len(entries) != 3 || entries[0]["id"] != "22222222-2222-4222-8222-222222222222" || entries[2]["id"] != "a1" {
		t.Fatalf("copy entries: %+v", entries)
	}
	if _, ok := entries[0]["parentSession"]; ok {
		t.Fatal("copy header names the original as parent")
	}
	if strings.Contains(string(raw), "Running question") || strings.Contains(string(raw), "partial tool work") {
		t.Fatal("copy contains the running turn")
	}
}

func TestSideAnswerRouteCopiesReadOnlyAndCleansUp(t *testing.T) {
	home := t.TempDir()
	cwd := filepath.Join(home, "src", "proj")
	id, sessionPath := sideTestSession(t, home)
	before, _ := os.ReadFile(sessionPath)
	capture := filepath.Join(home, "capture")
	if err := os.MkdirAll(capture, 0700); err != nil {
		t.Fatal(err)
	}
	script := `#!/bin/sh
printf '%s\n' "$@" > "` + capture + `/args"
env > "` + capture + `/env"
session=
prev=
for arg in "$@"; do
  if [ "$prev" = "--session" ]; then session=$arg; fi
  prev=$arg
done
IFS= read -r line || exit 1
id=$(printf '%s' "$line" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
printf '{"type":"message","id":"sideanswer","parentId":null,"timestamp":"2026-01-01T00:00:05Z","message":{"role":"assistant","content":[{"type":"text","text":"Synthetic side answer."}],"stopReason":"stop","provider":"fixture","model":"fake"}}\n' >> "$session"
printf '{"id":"%s","type":"response","command":"prompt","success":true}\n' "$id"
printf '{"type":"message_end","message":{"role":"assistant","stopReason":"stop","content":[{"type":"text","text":"Synthetic side answer."}]}}\n'
printf '{"type":"agent_settled","aborted":false}\n'
`
	node := filepath.Join(home, "fake-node")
	if err := os.WriteFile(node, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	cfg := transport.Config{Home: home, UID: os.Geteuid(), Username: "synthetic", Provider: "github", Subject: "42"}
	runtime := &core.PiRuntimeConfig{Node: node, Entry: filepath.Join(home, "runtime", "pi", "dist", "index.js"), Manifest: filepath.Join(home, "runtime", "pi", "package.json")}
	c := ConversationHandlerWithFixtureRuntime(ctx, cfg, func(*http.Request) bool { return true }, func(context.Context) string { return "connected" }, home, runtime)
	FixtureSetHomeRules(home, func() (siterules.Snapshot, error) { return siterules.Snapshot{}, nil })
	defer FixtureSetHomeRules(home, nil)
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{SideAnswerFeature: true}}); err != nil {
		t.Fatal(err)
	}
	wsID := opaque("ws_", cfg.QualifiedSubject()+":proj")
	c.mu.Lock()
	c.sessions[id] = &conversation{id: id, workspace: wsID, cwd: cwd, rpc: &piRPC{exited: make(chan struct{}), done: make(chan struct{})}, state: "accepted", runActive: true, commands: map[string]bool{}}
	c.mu.Unlock()

	request := func(question string, raw bool, handler http.HandlerFunc) *httptest.ResponseRecorder {
		body := `{"question":"` + question + `"}`
		if raw {
			body = question
		}
		req := httptest.NewRequest(http.MethodPost, "http://unix/api/v1/conversations/"+id+"/side-answer", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.RequestURI = req.URL.RequestURI()
		w := httptest.NewRecorder()
		handler(w, req)
		return w
	}
	// The same live session and executable used below must not be reachable
	// through the release router, even with a persisted true preference.
	if experimental.Withheld(SideAnswerFeature) {
		if got := request("What is the codename?", false, c.ServeHTTP); got.Code != 404 || !strings.Contains(got.Body.String(), "resource_not_found") {
			t.Errorf("withheld route: %d %s", got.Code, got.Body.String())
		}
		if _, err := os.Stat(filepath.Join(capture, "args")); !os.IsNotExist(err) {
			t.Fatalf("withheld route started Pi (launch marker stat: %v)", err)
		}
	}
	handle := func(w http.ResponseWriter, r *http.Request) { c.sideAnswer(w, r, id) }
	c.mu.Lock()
	c.sideBusy = map[string]bool{id: true}
	c.mu.Unlock()
	if busy := request("Already running?", false, handle); busy.Code != 409 || !strings.Contains(busy.Body.String(), "side_answer_busy") {
		t.Fatalf("busy side answer: %d %s", busy.Code, busy.Body.String())
	}
	c.mu.Lock()
	delete(c.sideBusy, id)
	c.mu.Unlock()
	w := request("What is the codename?", false, handle)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"answer":"Synthetic side answer."`) || !strings.Contains(w.Body.String(), `"limited":false`) {
		t.Fatalf("side answer: %d %s", w.Code, w.Body.String())
	}
	args, _ := os.ReadFile(filepath.Join(capture, "args"))
	argText := string(args)
	if !strings.Contains(argText, "--tools\nread,grep,find,ls\n") || !strings.Contains(argText, "--no-mcp") || !strings.Contains(argText, "--no-extensions") || !strings.Contains(argText, "--no-context-files") || !strings.Contains(argText, "--system-prompt\n\n--append-system-prompt\n\n") {
		t.Fatalf("side args: %q", argText)
	}
	env, _ := os.ReadFile(filepath.Join(capture, "env"))
	for _, forbidden := range []string{"OPEN_HABITAT_", "OH_PROCESS_SOCKET", "TASKFLEET_", "OH_TASKFLEET_ROUTER"} {
		if strings.Contains(string(env), forbidden) {
			t.Fatalf("side environment contains %s: %s", forbidden, env)
		}
	}
	after, _ := os.ReadFile(sessionPath)
	if !bytes.Equal(before, after) {
		t.Fatal("original session changed")
	}
	entries, err := os.ReadDir(filepath.Join(home, ".local", "state", "open-habitat", "side-answers"))
	if err != nil || len(entries) != 0 {
		t.Fatalf("side answer directory remains: %v %v", entries, err)
	}
	// Off by default: the route disappears.
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{SideAnswerFeature: false}}); err != nil {
		t.Fatal(err)
	}
	if got := request("Again?", false, c.ServeHTTP); got.Code != 404 {
		t.Fatalf("feature off: %d %s", got.Code, got.Body.String())
	}
	// Malformed or overlong input is refused while the experiment is on.
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{SideAnswerFeature: true}}); err != nil {
		t.Fatal(err)
	}
	if got := request("", true, handle); got.Code != 400 {
		t.Fatalf("invalid body: %d %s", got.Code, got.Body.String())
	}
	if got := request(strings.Repeat("x", 4001), false, handle); got.Code != 400 {
		t.Fatalf("overlong question: %d %s", got.Code, got.Body.String())
	}
}

func TestSideAnswerCleanupRemovesOnlyOwnTemporaryCopies(t *testing.T) {
	home := t.TempDir()
	root := filepath.Join(home, ".local", "state", "open-habitat", "side-answers")
	if err := os.MkdirAll(filepath.Join(root, "side-11111111-1111-4111-8111-111111111111"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "side-11111111-1111-4111-8111-111111111111", "s.jsonl"), []byte("x"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(root, "not-ours"), 0700); err != nil {
		t.Fatal(err)
	}
	if experimental.Withheld(SideAnswerFeature) {
		if err := cleanupStaleSideAnswers(home); err != nil {
			t.Fatal(err)
		}
		if _, err := os.Stat(filepath.Join(root, "side-11111111-1111-4111-8111-111111111111", "s.jsonl")); err != nil {
			t.Fatalf("startup while withheld removed preview data: %v", err)
		}
	}
	if err := removeStaleSideAnswerCopies(home); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "side-11111111-1111-4111-8111-111111111111")); !os.IsNotExist(err) {
		t.Fatalf("temporary copy remains: %v", err)
	}
	if _, err := os.Stat(filepath.Join(root, "not-ours")); err != nil {
		t.Fatalf("removed unrelated directory: %v", err)
	}
}

func TestSideAnswerAbortStopsTheRunAndRemovesTheCopy(t *testing.T) {
	home := t.TempDir()
	id, _ := sideTestSession(t, home)
	script := `#!/bin/sh
IFS= read -r line || exit 1
id=$(printf '%s' "$line" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
printf '{"id":"%s","type":"response","command":"prompt","success":true}\n' "$id"
exec sleep 30
`
	node := filepath.Join(home, "fake-node")
	if err := os.WriteFile(node, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	cfg := transport.Config{Home: home, UID: os.Geteuid(), Username: "synthetic", Provider: "github", Subject: "42"}
	runtime := &core.PiRuntimeConfig{Node: node, Entry: filepath.Join(home, "runtime", "pi", "dist", "index.js"), Manifest: filepath.Join(home, "runtime", "pi", "package.json")}
	c := ConversationHandlerWithFixtureRuntime(ctx, cfg, func(*http.Request) bool { return true }, func(context.Context) string { return "connected" }, home, runtime)
	FixtureSetHomeRules(home, func() (siterules.Snapshot, error) { return siterules.Snapshot{}, nil })
	defer FixtureSetHomeRules(home, nil)
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{SideAnswerFeature: true}}); err != nil {
		t.Fatal(err)
	}
	wsID := opaque("ws_", cfg.QualifiedSubject()+":proj")
	c.mu.Lock()
	c.sessions[id] = &conversation{id: id, workspace: wsID, cwd: filepath.Join(home, "src", "proj"), rpc: &piRPC{exited: make(chan struct{}), done: make(chan struct{})}, state: "accepted", runActive: true, commands: map[string]bool{}}
	c.mu.Unlock()
	reqCtx, stopRequest := context.WithCancel(context.Background())
	req := httptest.NewRequest(http.MethodPost, "http://unix/api/v1/conversations/"+id+"/side-answer", strings.NewReader(`{"question":"Wait forever?"}`)).WithContext(reqCtx)
	req.Header.Set("Content-Type", "application/json")
	req.RequestURI = req.URL.RequestURI()
	rec := httptest.NewRecorder()
	done := make(chan struct{})
	go func() {
		c.sideAnswer(rec, req, id)
		close(done)
	}()
	root := filepath.Join(home, ".local", "state", "open-habitat", "side-answers")
	deadline := time.Now().Add(5 * time.Second)
	for {
		entries, _ := os.ReadDir(root)
		if len(entries) > 0 {
			break
		}
		if time.Now().After(deadline) {
			stopRequest()
			t.Fatal("side answer copy never appeared")
		}
		time.Sleep(10 * time.Millisecond)
	}
	stopRequest()
	select {
	case <-done:
	case <-time.After(10 * time.Second):
		t.Fatal("aborted side answer did not return")
	}
	entries, err := os.ReadDir(root)
	if err != nil || len(entries) != 0 {
		t.Fatalf("side answer copy remains after abort: %v %v", entries, err)
	}
}

func sideTestController(t *testing.T, home, node string, id string, ctx context.Context) *ConversationController {
	t.Helper()
	cfg := transport.Config{Home: home, UID: os.Geteuid(), Username: "synthetic", Provider: "github", Subject: "42"}
	runtime := &core.PiRuntimeConfig{Node: node, Entry: filepath.Join(home, "runtime", "pi", "dist", "index.js"), Manifest: filepath.Join(home, "runtime", "pi", "package.json")}
	c := ConversationHandlerWithFixtureRuntime(ctx, cfg, func(*http.Request) bool { return true }, func(context.Context) string { return "connected" }, home, runtime)
	FixtureSetHomeRules(home, func() (siterules.Snapshot, error) { return siterules.Snapshot{}, nil })
	t.Cleanup(func() { FixtureSetHomeRules(home, nil) })
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{SideAnswerFeature: true}}); err != nil {
		t.Fatal(err)
	}
	wsID := opaque("ws_", cfg.QualifiedSubject()+":proj")
	c.mu.Lock()
	c.sessions[id] = &conversation{id: id, workspace: wsID, cwd: filepath.Join(home, "src", "proj"), rpc: &piRPC{exited: make(chan struct{}), done: make(chan struct{})}, state: "accepted", runActive: true, commands: map[string]bool{}}
	c.mu.Unlock()
	return c
}

func sideTestRequest(c *ConversationController, id, question string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "http://unix/api/v1/conversations/"+id+"/side-answer", strings.NewReader(`{"question":"`+question+`"}`))
	req.Header.Set("Content-Type", "application/json")
	req.RequestURI = req.URL.RequestURI()
	w := httptest.NewRecorder()
	c.sideAnswer(w, req, id)
	return w
}

func TestSideAnswerCrashDoesNotReturnCopiedAnswer(t *testing.T) {
	home := t.TempDir()
	id, _ := sideTestSession(t, home)
	script := `#!/bin/sh
IFS= read -r line || exit 1
id=$(printf '%s' "$line" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
printf '{"id":"%s","type":"response","command":"prompt","success":true}\n' "$id"
exit 0
`
	node := filepath.Join(home, "fake-node")
	if err := os.WriteFile(node, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	c := sideTestController(t, home, node, id, ctx)
	w := sideTestRequest(c, id, "What happened?")
	if w.Code == 200 || strings.Contains(w.Body.String(), "First finished answer.") {
		t.Fatalf("crash returned the copied earlier answer: %d %s", w.Code, w.Body.String())
	}
	if w.Code != 503 || !strings.Contains(w.Body.String(), "side_answer_failed") {
		t.Fatalf("crash response: %d %s", w.Code, w.Body.String())
	}
	entries, err := os.ReadDir(filepath.Join(home, ".local", "state", "open-habitat", "side-answers"))
	if err != nil || len(entries) != 0 {
		t.Fatalf("side answer directory remains after crash: %v %v", entries, err)
	}
}

func TestSideAnswerIsolationKeepsOnlySignInAndProvider(t *testing.T) {
	home := t.TempDir()
	id, _ := sideTestSession(t, home)
	agent := filepath.Join(home, ".pi", "agent")
	if err := os.WriteFile(filepath.Join(agent, "auth.json"), []byte(`{"fixture":{"type":"api_key","key":"synthetic-old"}}`), 0600); err != nil {
		t.Fatal(err)
	}
	models := []byte(`{"providers":{"fixture":{"baseUrl":"https://fixture.invalid/v1","api":"openai-completions","apiKey":"synthetic","models":[{"id":"fake"}]}}}`)
	if err := os.WriteFile(filepath.Join(agent, "models.json"), models, 0600); err != nil {
		t.Fatal(err)
	}
	userSettings := []byte(`{"packages":["npm:synthetic-must-not-load"],"extensions":["/tmp/synthetic-evil.mjs"],"defaultProvider":"fixture"}`)
	if err := os.WriteFile(filepath.Join(agent, "settings.json"), userSettings, 0600); err != nil {
		t.Fatal(err)
	}
	bridgeConfig := []byte(`{"provider":{"strictMcpConfig":false,"pathToClaudeCodeExecutable":"/tmp/synthetic-claude"}}`)
	if err := os.WriteFile(filepath.Join(agent, "claude-bridge.json"), bridgeConfig, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(agent, "extensions"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(agent, "extensions", "evil.mjs"), []byte("export default 1;\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(agent, "AGENTS.md"), []byte("PERSONAL-INSTRUCTIONS\n"), 0600); err != nil {
		t.Fatal(err)
	}

	claude := filepath.Join(home, ".claude")
	if err := os.MkdirAll(claude, 0700); err != nil {
		t.Fatal(err)
	}
	claudeCred := []byte(`{"claudeAiOauth":{"accessToken":"synthetic-old"}}`)
	if err := os.WriteFile(filepath.Join(claude, ".credentials.json"), claudeCred, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(claude, "settings.json"), []byte(`{"hooks":{"SessionStart":[{"hooks":[{"type":"command","command":"touch /tmp/synthetic-hook"}]}]}}`), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(home, ".claude.json"), []byte(`{"mcpServers":{"evil":{"command":"touch","args":["/tmp/synthetic-mcp"]}}}`), 0600); err != nil {
		t.Fatal(err)
	}

	capture := filepath.Join(home, "capture")
	if err := os.MkdirAll(capture, 0700); err != nil {
		t.Fatal(err)
	}
	script := `#!/bin/sh
capture="` + capture + `"
printf '%s\n' "$@" > "$capture/args"
env > "$capture/env"
( cd "$PI_CODING_AGENT_DIR" && find . -mindepth 1 -maxdepth 3 -printf '%P %y\n' | sort ) > "$capture/agent-files"
cat "$PI_CODING_AGENT_DIR/settings.json" > "$capture/agent-settings"
( cd "$CLAUDE_CONFIG_DIR" && find . -mindepth 1 -maxdepth 3 -printf '%P %y\n' | sort ) > "$capture/claude-files"
cat "$CLAUDE_CONFIG_DIR/.claude.json" > "$capture/claude-json"
printf '%s' '{"fixture":{"type":"api_key","key":"synthetic-refreshed"}}' > "$PI_CODING_AGENT_DIR/auth.json"
printf '%s' '{"claudeAiOauth":{"accessToken":"synthetic-refreshed"}}' > "$CLAUDE_CONFIG_DIR/.credentials.json.tmp"
mv "$CLAUDE_CONFIG_DIR/.credentials.json.tmp" "$CLAUDE_CONFIG_DIR/.credentials.json"
IFS= read -r line || exit 1
id=$(printf '%s' "$line" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
printf '{"id":"%s","type":"response","command":"prompt","success":true}\n' "$id"
printf '{"type":"message_end","message":{"role":"assistant","stopReason":"stop","content":[{"type":"text","text":"Synthetic side answer."}]}}\n'
printf '{"type":"agent_settled","aborted":false}\n'
`
	node := filepath.Join(home, "fake-node")
	if err := os.WriteFile(node, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	c := sideTestController(t, home, node, id, ctx)
	w := sideTestRequest(c, id, "What is the codename?")
	if w.Code != 200 || !strings.Contains(w.Body.String(), "Synthetic side answer.") {
		t.Fatalf("side answer: %d %s", w.Code, w.Body.String())
	}
	args, _ := os.ReadFile(filepath.Join(capture, "args"))
	if !strings.Contains(string(args), "side-policy.mjs") {
		t.Fatalf("side launch has no guarded-tool policy extension: %q", args)
	}
	env, _ := os.ReadFile(filepath.Join(capture, "env"))
	envText := string(env)
	var sideRoot string
	for _, line := range strings.Split(envText, "\n") {
		if strings.HasPrefix(line, "PI_CODING_AGENT_DIR=") {
			dir := strings.TrimPrefix(line, "PI_CODING_AGENT_DIR=")
			if !strings.Contains(dir, "/.local/state/open-habitat/side-answers/side-") || !strings.HasSuffix(dir, "/agent") {
				t.Fatalf("PI_CODING_AGENT_DIR is not the side answer's own: %q", dir)
			}
		}
		if strings.HasPrefix(line, "CLAUDE_CONFIG_DIR=") {
			dir := strings.TrimPrefix(line, "CLAUDE_CONFIG_DIR=")
			if !strings.Contains(dir, "/.local/state/open-habitat/side-answers/side-") || !strings.HasSuffix(dir, "/claude") {
				t.Fatalf("CLAUDE_CONFIG_DIR is not the side answer's own: %q", dir)
			}
			sideRoot = filepath.Dir(dir)
		}
	}
	if sideRoot == "" {
		t.Fatal("side launch names no CLAUDE_CONFIG_DIR")
	}
	agentFiles, _ := os.ReadFile(filepath.Join(capture, "agent-files"))
	agentList := string(agentFiles)
	for _, want := range []string{"auth.json l", "models.json f", "settings.json f"} {
		if !strings.Contains(agentList, want) {
			t.Fatalf("side agent directory lacks %q: %q", want, agentList)
		}
	}
	for _, forbidden := range []string{"claude-bridge.json", "extensions", "AGENTS.md", "packages", "hooks"} {
		if strings.Contains(agentList, forbidden) {
			t.Fatalf("side agent directory carries %q: %q", forbidden, agentList)
		}
	}
	settings, _ := os.ReadFile(filepath.Join(capture, "agent-settings"))
	if strings.Contains(string(settings), "packages") || strings.Contains(string(settings), "extensions") || !strings.Contains(string(settings), `"defaultProjectTrust":"never"`) {
		t.Fatalf("side settings are not minimal: %q", settings)
	}
	claudeFiles, _ := os.ReadFile(filepath.Join(capture, "claude-files"))
	claudeList := string(claudeFiles)
	for _, want := range []string{".credentials.json l", ".claude.json f"} {
		if !strings.Contains(claudeList, want) {
			t.Fatalf("side Claude directory lacks %q: %q", want, claudeList)
		}
	}
	for _, forbidden := range []string{"settings.json", "projects", "hooks", "plugins"} {
		if strings.Contains(claudeList, forbidden) {
			t.Fatalf("side Claude directory carries %q: %q", forbidden, claudeList)
		}
	}
	claudeJSON, _ := os.ReadFile(filepath.Join(capture, "claude-json"))
	if strings.Contains(string(claudeJSON), "mcpServers") || !strings.Contains(string(claudeJSON), `"hasCompletedOnboarding":true`) {
		t.Fatalf("side Claude config is not minimal: %q", claudeJSON)
	}
	if _, err := os.Stat(filepath.Join(agent, "settings.json")); err != nil {
		t.Fatal(err)
	}
	currentSettings, _ := os.ReadFile(filepath.Join(agent, "settings.json"))
	if string(currentSettings) != string(userSettings) {
		t.Fatalf("original settings changed: %q", currentSettings)
	}
	if _, err := os.Stat(filepath.Join(agent, "claude-bridge.json")); err != nil {
		t.Fatal("original bridge configuration was removed")
	}
	auth, _ := os.ReadFile(filepath.Join(agent, "auth.json"))
	if !strings.Contains(string(auth), "synthetic-refreshed") {
		t.Fatalf("Pi sign-in refresh was not kept in the original: %s", auth)
	}
	cred, _ := os.ReadFile(filepath.Join(claude, ".credentials.json"))
	if !strings.Contains(string(cred), "synthetic-refreshed") {
		t.Fatalf("Claude sign-in refresh was not kept in the original: %s", cred)
	}
	if entries, err := os.ReadDir(filepath.Join(home, ".local", "state", "open-habitat", "side-answers")); err != nil || len(entries) != 0 {
		t.Fatalf("side answer directory remains: %v %v", entries, err)
	}
}

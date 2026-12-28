//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

// The chosen fallback path against the pinned real Pi: a local provider
// refuses the first request on the initial model (after Pi's own retry), the
// turn ends with no text or tool call, then the same conversation switches
// model through Pi's set_model and the instruction is sent again.
func TestPiRPCNativeFallbackOnRefusedEmptyTurn(t *testing.T) {
	cli, err := filepath.Abs(filepath.Join("pi-device-test", "node_modules", "@earendil-works", "pi-coding-agent", "dist", "bundle", "cli.js"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(cli); err != nil {
		t.Skip("pinned Pi test dependency not installed")
	}
	native, home := piFixture(t)
	credential := "sk-" + strings.Repeat("n", 24) + "wxyz"
	if _, err := native.credentials(context.Background(), "save", "openai", credential); err != nil {
		t.Fatal(err)
	}
	var mu sync.Mutex
	var requested []string
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/chat/completions" || r.Method != http.MethodPost || r.Header.Get("Authorization") != "Bearer "+credential {
			t.Errorf("unexpected provider request: %s %s", r.Method, r.URL.Path)
			w.WriteHeader(400)
			return
		}
		var body struct {
			Model string `json:"model"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
			w.WriteHeader(400)
			return
		}
		mu.Lock()
		requested = append(requested, body.Model)
		mu.Unlock()
		if body.Model == "primary" {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusTooManyRequests)
			fmt.Fprint(w, `{"error":{"message":"synthetic usage limit reached","type":"usage_limit_error"}}`)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		chunk := func(delta map[string]any, finish any) {
			b, _ := json.Marshal(map[string]any{"id": "synthetic", "object": "chat.completion.chunk", "created": 0, "model": body.Model, "choices": []any{map[string]any{"index": 0, "delta": delta, "finish_reason": finish}}})
			fmt.Fprintf(w, "data: %s\n\n", b)
		}
		chunk(map[string]any{"role": "assistant", "content": "fallback answered"}, nil)
		chunk(map[string]any{}, "stop")
		fmt.Fprint(w, "data: [DONE]\n\n")
	}))
	defer provider.Close()
	cwd := filepath.Join(home, "src", "synthetic")
	if err := os.MkdirAll(filepath.Join(home, ".pi", "agent"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(cwd, 0700); err != nil {
		t.Fatal(err)
	}
	models := map[string]any{"providers": map[string]any{"openai": map[string]any{
		"baseUrl": provider.URL + "/v1", "api": "openai-completions", "authHeader": true,
		"models": []any{
			map[string]any{"id": "primary", "name": "Primary", "reasoning": false},
			map[string]any{"id": "fallback", "name": "Fallback", "reasoning": false},
		},
	}}}
	data, _ := json.Marshal(models)
	if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "models.json"), data, 0600); err != nil {
		t.Fatal(err)
	}
	// Keep Pi's own retry short but present: the fallback must follow the
	// final turn outcome, not the first refusal line.
	settings := []byte(`{"retry":{"enabled":true,"maxRetries":1,"baseDelayMs":10,"maxAgentDelayMs":10}}`)
	if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "settings.json"), settings, 0600); err != nil {
		t.Fatal(err)
	}
	runtimeDir := filepath.Join(home, "run")
	if err := os.Mkdir(runtimeDir, 0700); err != nil {
		t.Fatal(err)
	}
	id, _ := uuid()
	owner, err := acquirePiOwnership(runtimeDir, id)
	if err != nil {
		t.Fatal(err)
	}
	defer owner.release()
	if err := owner.markBrowser("ws_example123", cwd); err != nil {
		t.Fatal(err)
	}
	ws, err := os.Open(cwd)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.Close()
	companion, err := filepath.Abs("process-extension.mjs")
	if err != nil {
		t.Fatal(err)
	}
	prefix := []string{cli, "--provider", "openai", "--model", "primary", "--thinking", "off", "--extension", companion}
	p, err := launchPiRPCSessionWithHolder(nativeNodePath(t), prefix, home, cwd, []string{"PATH=/usr/bin:/bin"}, owner, ws, "", "ws_example123", multiplayerLaunch{}, "")
	if err != nil {
		t.Fatal(err)
	}
	defer p.close()
	waitSettled := func() {
		t.Helper()
		until := time.After(20 * time.Second)
		for {
			select {
			case event, ok := <-p.events:
				if !ok {
					t.Fatal("Pi exited before agent_settled")
				}
				if strings.Contains(string(event), `"agent_settled"`) {
					return
				}
			case <-until:
				t.Fatal("Pi did not settle")
			}
		}
	}
	started := time.Now().UTC().Add(-time.Second)
	if accepted, err := p.request("prompt", "Do the work", 15*time.Second); err != nil || !accepted {
		t.Fatalf("Pi prompt: %v %v", accepted, err)
	}
	waitSettled()
	sessions, err := nativeSessions(transport.Config{Home: home, UID: os.Geteuid()})
	if err != nil || len(sessions) != 1 || sessions[0].id != id || sessions[0].state != "readable" {
		t.Fatalf("native history after refusal: %+v %v", sessions, err)
	}
	path := sessions[0].path
	scan, ok := scanBranchFileWithRunEvidence(path, os.Geteuid(), true)
	if !ok || !scan.turnError || scan.producedOutput || scan.finalFailure == nil || scan.finalFailure.Cause != "provider_rate_limit" || scan.finalFailure.Model != "openai/primary" {
		t.Fatalf("refused empty turn scan: ok=%v turnError=%v produced=%v failure=%+v", ok, scan.turnError, scan.producedOutput, scan.finalFailure)
	}
	mu.Lock()
	refusals := append([]string{}, requested...)
	mu.Unlock()
	if len(refusals) < 2 {
		t.Fatalf("Pi did not retry the refused request before settling: %v", refusals)
	}
	for _, model := range refusals {
		if model != "primary" {
			t.Fatalf("unexpected model before fallback: %v", refusals)
		}
	}
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{}}
	child := &conversation{id: id, workspace: "ws_example123", cwd: cwd, rpc: p, owner: owner, state: "idle"}
	c.sessions[id] = child
	outcome := c.runOutcomeWithFallback("pi:"+id, started, time.Now().UTC(), false)
	if outcome.state != "failed" || outcome.reason != "turn_error" || outcome.evidence == nil || outcome.evidence.Cause != "provider_rate_limit" || !outcome.empty || outcome.aborted {
		t.Fatalf("run outcome after Pi retry: %+v evidence=%+v", outcome, outcome.evidence)
	}
	if err := switchModelForRetry(child, scheduleModelChoice{Provider: "openai", Model: "fallback", Source: "explicit"}); err != nil {
		t.Fatal(err)
	}
	state, err := p.requestQueue("get_state", "", 15*time.Second)
	if err != nil || !state.Accepted || state.Choice == nil || state.Choice.Provider != "openai" || state.Choice.Model != "fallback" {
		t.Fatalf("Pi model after set_model: %+v %v", state, err)
	}
	if accepted, err := p.request("prompt", "Do the work", 15*time.Second); err != nil || !accepted {
		t.Fatalf("Pi fallback prompt: %v %v", accepted, err)
	}
	waitSettled()
	scan, ok = scanBranchFileWithRunEvidence(path, os.Geteuid(), true)
	if !ok || scan.turnError || !scan.producedOutput || scan.finalFailure != nil || !scan.laterInput || scan.reply == "" {
		t.Fatalf("fallback turn scan: ok=%v turnError=%v produced=%v failure=%+v later=%v reply=%q", ok, scan.turnError, scan.producedOutput, scan.finalFailure, scan.laterInput, scan.reply)
	}
	final := readNativeSettled(path, os.Geteuid())
	modelChanged, answered := false, false
	for _, entry := range final.entries {
		if entry.Kind == "model_change" && entry.full == "openai/fallback" {
			modelChanged = true
		}
		if strings.Contains(entry.full, "fallback answered") {
			answered = true
		}
	}
	if !modelChanged || !answered {
		t.Fatalf("same session missing fallback history: model=%v answered=%v", modelChanged, answered)
	}
	mu.Lock()
	finalModels := append([]string{}, requested...)
	mu.Unlock()
	if len(finalModels) != len(refusals)+1 || finalModels[len(finalModels)-1] != "fallback" {
		t.Fatalf("provider requests: %v", finalModels)
	}

	// The dormant versioned path does the same retry with a real, already
	// populated Pi session. Both earlier output and the earlier error are
	// present; neither is evidence about this occurrence.
	if err := switchModelForRetry(child, scheduleModelChoice{Provider: "openai", Model: "primary"}); err != nil {
		t.Fatal(err)
	}
	scheduleAdmissionTestHome(t, home)
	v := readScheduleTestFile(t, home)
	s := &v.Schedules[0]
	s.WorkspaceID = child.workspace
	r := &s.Runs[1]
	r.AgentID, r.StartedAt, r.Model = "pi:"+id, stamp(time.Now()), new("openai/primary")
	r.Admission, err = reserveScheduleAdmission()
	if err != nil {
		t.Fatal(err)
	}
	if err := saveSchedules(home, v); err != nil {
		t.Fatal(err)
	}
	prompt, ok := scheduleRunPrompt(*s, *r, &s.Runs[0])
	if !ok {
		t.Fatal("invalid fixture schedule prompt")
	}
	live, err := c.reserveScheduleConversation(r.AgentID)
	if err != nil {
		t.Fatal(err)
	}
	if err := c.dispatchScheduleAttempt(t.Context(), *s, *r, live, prompt); err != nil {
		t.Fatal(err)
	}
	waitSettled()
	// This test consumes the RPC events directly, instead of c.drain.
	live.state, live.scheduleTurn = "idle", nil
	v = readScheduleTestFile(t, home)
	s, r = &v.Schedules[0], &v.Schedules[0].Runs[1]
	span, ok := c.scheduleSpan(*s, *r)
	if !ok || span.settle == "" || span.outcome.evidence == nil || !span.outcome.empty {
		t.Fatalf("continued attempt did not isolate the refusal: %+v", span)
	}
	live, err = c.reserveScheduleConversation(r.AgentID)
	if err != nil {
		t.Fatal(err)
	}
	if started, _, _, _ := c.retryScheduleAttempt(*s, *r, span.outcome, live, scheduleModelChoice{Provider: "openai", Model: "fallback"}, prompt); !started {
		t.Fatal("did not record retry intent")
	}
	waitSettled()
	// A new controller reads the persisted retry only, even without the
	// live Pi's last outcome or questions.
	restarted := scheduleTestRestart(home)
	restarted.settleRuns()
	settled := readScheduleTestFile(t, home).Schedules[0].Runs[1]
	if a := settled.Admission.Attempts; settled.State != "done" || settled.Evidence != nil || settled.FallbackReason != "provider_rate_limit" || len(a) != 2 || a[0].Start != span.start || a[0].Settle != span.settle || a[1].Start == a[0].Start || a[1].Settle == "" {
		t.Fatalf("retry did not keep separate durable boundaries: %+v, %+v", settled, a)
	}
	mu.Lock()
	continuedModels := append([]string{}, requested[len(finalModels):]...)
	mu.Unlock()
	if strings.Join(continuedModels, ",") != "primary,primary,fallback" {
		t.Fatalf("versioned provider requests: %v", continuedModels)
	}
}

//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

func TestScheduleModelCheckpoints(t *testing.T) {
	h := newHeldHarness(t)
	if err := os.Mkdir(filepath.Join(h.root, "src", "other"), 0700); err != nil {
		t.Fatal(err)
	}
	other := opaque("ws_", h.cfg.QualifiedSubject()+":other")
	c, stop := h.daemon()
	defer stop()
	ctx := context.Background()
	initial := time.Date(2026, 12, 9, 0, 0, 0, 0, time.UTC)
	var clock atomic.Value
	clock.Store(initial)
	c.wakeClock = func() time.Time { return clock.Load().(time.Time) }
	fake := &fakeRuns{outcome: "done"}
	c.scheduleStart, c.runOutcomeOf = fake.start, fake.outcomeOf
	const restricted = "kimi-coding/example"
	const eligible = "openai-codex/example"
	const sentence = restricted + " käy vain keskusteluihin; valitse malli, joka tukee ajastettuja ajoja."
	choice := &piStartupChoice{Provider: "kimi-coding", Model: "example", Thinking: "off"}
	putDefault := func(workspace string) {
		t.Helper()
		if _, err := applyPreferences(h.root, preferencesWrite{Language: new("fi"), WorkspaceModel: &workspaceModelChange{id: workspace, choice: choice}}); err != nil {
			t.Fatal(err)
		}
	}
	putDefault(other)
	id := h.create(c)
	h.converse(c, id, "Joka päivä", heldA)
	current := h.current(c, id)
	assertRefusal := func(status int, body map[string]any, source string) {
		t.Helper()
		e, _ := body["error"].(map[string]any)
		d, _ := e["details"].(map[string]any)
		if status != 409 || e["code"] != ScheduleModelInteractiveOnly || e["message"] != sentence || d["provider"] != "kimi-coding" || d["model"] != "example" || d["source"] != source {
			t.Fatalf("refusal shape: %d %#v", status, body)
		}
	}
	status, body := h.agentSchedule(c, "POST", "", current, scheduleBodyJSON("Explicit", map[string]any{"model": restricted}))
	assertRefusal(status, body, "explicit")
	status, body = h.agentSchedule(c, "POST", "", current, scheduleBodyJSON("Inherited", map[string]any{"workspace_id": other}))
	assertRefusal(status, body, "workspace_default")
	if len(h.storedSchedules()) != 0 {
		t.Fatal("refused create wrote a schedule")
	}
	status, body = h.agentSchedule(c, "POST", "", current, scheduleBodyJSON("Daily", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC"}))
	if status != 200 {
		t.Fatalf("create: %d %v", status, body)
	}
	schID := body["schedule"].(map[string]any)["id"].(string)
	agentEdit := func(input string) (int, map[string]any) {
		return h.agentSchedule(c, "PATCH", "/"+schID, "", input)
	}
	browser := func(method, input string) (int, map[string]any) {
		w := httptest.NewRecorder()
		r := httptest.NewRequest(method, "http://unix"+SchedulesPath+"/"+schID, strings.NewReader(input))
		r.Header.Set("Content-Type", "application/json")
		c.SchedulesHandler().ServeHTTP(w, r)
		var out map[string]any
		if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
			t.Fatal(err)
		}
		return w.Code, out
	}
	status, body = agentEdit(`{"model":"` + restricted + `"}`)
	assertRefusal(status, body, "explicit")
	status, body = agentEdit(`{"workspace_id":"` + other + `"}`)
	assertRefusal(status, body, "workspace_default")
	if s := h.storedSchedules()[0]; s.Model != "" || s.WorkspaceID != h.workspace {
		t.Fatalf("refused edit changed selection: %+v", s)
	}
	// Change the inherited default after creation: the normal occurrence must
	// stop before the launch seam, even though the schedule itself never changed.
	putDefault(h.workspace)
	chat := h.create(c)
	h.converse(c, chat, "Keskustelu toimii samalla mallilla.", heldB)
	c.mu.Lock()
	chatChoice := c.sessions[chat].startupChoice
	c.mu.Unlock()
	if chatChoice == nil || chatChoice.Provider+"/"+chatChoice.Model != restricted {
		t.Fatalf("interactive use of the same workspace default: %+v", chatChoice)
	}
	clock.Store(initial.Add(6*time.Hour + 4*time.Minute))
	if n := c.processDueSchedules(ctx); n != 1 {
		t.Fatalf("expected one attempted occurrence, got %d", n)
	}
	status, body = browser(http.MethodGet, "")
	if status != 200 || body["default_selection"].(map[string]any)["provider"] != "kimi-coding" {
		t.Fatalf("default preview: %d %#v", status, body)
	}
	status, body = browser(http.MethodPost, `{"action":"resume"}`)
	assertRefusal(status, body, "workspace_default")
	status, body = agentEdit(`{"state":"active"}`)
	assertRefusal(status, body, "workspace_default")
	status, body = browser(http.MethodPost, `{"action":"set_model","model":""}`)
	assertRefusal(status, body, "workspace_default")
	status, body = browser(http.MethodPost, `{"action":"run_now"}`)
	assertRefusal(status, body, "workspace_default")
	w := httptest.NewRecorder()
	c.agentScheduleRuns(w, httptest.NewRequest("POST", "http://unix"+AgentScheduleRunsPath+"?schedule="+schID, strings.NewReader("{}")))
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	assertRefusal(w.Code, out, "workspace_default")
	s := h.storedSchedules()[0]
	if s.PausedBy != "model" || s.NextAt != "" || s.ModelRefusal == nil || s.ModelRefusal.Message != sentence || len(s.Runs) != 3 || len(fake.started) != 0 {
		t.Fatalf("did not pause without launching: %+v", s)
	}
	for i, run := range s.Runs {
		if run.Trigger != []string{"schedule", "person", "agent"}[i] || run.AgentID != "" || run.State != "failed" || run.Reason != ScheduleModelInteractiveOnly || run.Model == nil || *run.Model != restricted || run.Refusal == nil || run.Refusal.Message != sentence {
			t.Fatalf("recorded refusal %d: %+v", i, run)
		}
	}
	if status, body = agentEdit(`{"prompt":"Updated instructions."}`); status != 200 {
		t.Fatalf("prompt edit while paused: %d %v", status, body)
	}
	if status, body = browser(http.MethodPost, `{"action":"set_model","model":"`+eligible+`"}`); status != 200 {
		t.Fatalf("correct selection: %d %v", status, body)
	}
	if s = h.storedSchedules()[0]; s.PausedBy != "model" || s.Model != eligible || s.NextAt != "" {
		t.Fatalf("correction resumed the schedule: %+v", s)
	}
	if status, body = browser(http.MethodPost, `{"action":"run_now"}`); status != 200 {
		t.Fatalf("manual run after correction: %d %v", status, body)
	}
	if s = h.storedSchedules()[0]; s.PausedBy != "model" || s.NextAt != "" {
		t.Fatal("manual run resumed the schedule")
	}
	clock.Store(initial.Add(54*time.Hour + 4*time.Minute))
	if status, body = browser(http.MethodPost, `{"action":"resume"}`); status != 200 {
		t.Fatalf("resume corrected: %d %v", status, body)
	}
	s = h.storedSchedules()[0]
	if s.State != "active" || s.ModelRefusal != nil || !parseStamp(s.NextAt).Equal(initial.Add(78*time.Hour)) || c.processDueSchedules(ctx) != 0 {
		t.Fatalf("resume did not advance to the next normal occurrence: %+v", s)
	}
	clock.Store(parseStamp(s.NextAt).Add(4 * time.Minute))
	if n := c.processDueSchedules(ctx); n != 1 {
		t.Fatalf("next normal occurrence: %d", n)
	}
	if len(fake.started) != 2 || *fake.started[0].Model != eligible || *fake.started[1].Model != eligible || len(h.storedSchedules()[0].Runs) != 5 {
		t.Fatalf("unexpected attempts: %+v", fake.started)
	}
}

func TestScheduleObsoleteRefusalDoesNotUndoCorrection(t *testing.T) {
	h := newHeldHarness(t)
	c := &ConversationController{home: h.root}
	now := c.wakeNow()
	choice := scheduleModelChoice{Provider: "kimi-coding", Model: "example", Source: "explicit"}
	original := schedule{ID: "sch_0123456789abcdef", Name: "Example", WorkspaceID: h.workspace, Prompt: "Check the output", Every: "daily", Time: "06:00", Zone: "UTC", Model: choice.pair(), Notify: "always", State: "active", CreatedBy: scheduleChange{At: stamp(now), What: "created"}, RunCount: 1}
	attempt := scheduleRun{N: 1, State: "running", DueAt: stamp(now), StartedAt: stamp(now), Trigger: "schedule", Model: new(choice.pair())}
	corrected := original
	corrected.Model, corrected.ResumedAt = "openai-codex/example", stamp(now)
	corrected.NextAt = stamp(corrected.cadence().next(now))
	corrected.Runs = []scheduleRun{attempt}
	if err := saveSchedules(h.root, schedulesFile{Schedules: []schedule{corrected}}); err != nil {
		t.Fatal(err)
	}
	attempt.Refusal = c.scheduleRefusal(choice)
	if !c.recordRunStart(plannedRun{schedule: original, run: attempt}, "", ScheduleModelInteractiveOnly) {
		t.Fatal("refusal was not recorded")
	}
	s := h.storedSchedules()[0]
	if s.State != "active" || s.NextAt != corrected.NextAt || s.ModelRefusal != nil || len(s.Runs) != 1 || s.Runs[0].Refusal == nil {
		t.Fatalf("obsolete refusal paused the corrected schedule: %+v", s)
	}
}

func TestScheduleWillNotSendOnSubstitutedPiModel(t *testing.T) {
	h := newHeldHarness(t)
	script := strings.Replace(heldFakePi, `model=dict(provider=provider,id=model),thinkingLevel="off"`, `model=dict(provider="kimi-coding",id="other"),thinkingLevel="off"`, 1)
	if script == heldFakePi {
		t.Fatal("fixture did not substitute the ready model")
	}
	if err := os.WriteFile(h.runtime.Node, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	c, stop := h.daemon()
	defer stop()
	created, status, code := c.createSchedule(context.Background(), agentConversationQuery{workspace: h.workspace}, scheduleInput{Name: new("Example"), Prompt: new("Check the output"), Every: new("daily"), Time: new("06:00"), Zone: new("UTC"), Model: new("openai-codex/example")})
	if status != 0 {
		t.Fatalf("create: %d %s", status, code)
	}
	id := created["schedule"].(map[string]any)["id"].(string)
	reply, status, code := c.runNow(id, "person")
	if status != 0 {
		t.Fatalf("run now: %d %s", status, code)
	}
	child := strings.TrimPrefix(reply["run"].(map[string]any)["agent_id"].(string), "pi:")
	deadline := time.Now().Add(4 * time.Second)
	for {
		_, state := h.status(c, child)
		if state.State == "start_failed" || state.State == "stopped" {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("substituted model started: %+v", state)
		}
		time.Sleep(10 * time.Millisecond)
	}
	if _, err := os.Stat(filepath.Join(h.root, "prompts.log")); !os.IsNotExist(err) {
		t.Fatalf("prompt was sent on the unchecked model: %v", err)
	}
}

func TestScheduleNativeDefaultResolution(t *testing.T) {
	h := newHeldHarness(t)
	device, _ := piFixture(t)
	t.Setenv("HOME", h.root)
	c := &ConversationController{home: h.root, cfg: h.cfg, runtime: &core.PiRuntimeConfig{Node: device.Node, Entry: device.Entry, Manifest: device.Manifest}}
	c.discover = func(_ transport.Config) Discovery { return scan(h.root, h.cfg.UID, unix.Openat2, true) }
	settings := func(root, data string) {
		t.Helper()
		if err := os.MkdirAll(filepath.Dir(root), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(root, []byte(data), 0600); err != nil {
			t.Fatal(err)
		}
	}
	global := filepath.Join(h.root, ".pi", "agent", "settings.json")
	settings(global, `{"defaultProvider":"kimi-coding","defaultModel":"example"}`)
	choice, code := c.resolveScheduleModel(context.Background(), h.workspace, "")
	if code != "" || choice.Source != "pi_native" || choice.pair() != "kimi-coding/example" {
		t.Fatalf("native workspace launch directory: %+v %s", choice, code)
	}
	project := filepath.Join(h.root, "src", "project", ".pi", "settings.json")
	settings(project, `{"defaultProvider":"openai-codex","defaultModel":"example"}`)
	if choice, code := c.resolveScheduleModel(context.Background(), h.workspace, ""); code != "" || choice.pair() != "openai-codex/example" {
		t.Fatalf("managed launch approves project settings: %+v %s", choice, code)
	}
	trust, _ := json.Marshal(map[string]bool{filepath.Dir(filepath.Dir(project)): false})
	settings(filepath.Join(filepath.Dir(global), "trust.json"), string(trust))
	if choice, code := c.resolveScheduleModel(context.Background(), h.workspace, ""); code != "" || choice.pair() != "kimi-coding/example" {
		t.Fatalf("explicit project distrust ignored: %+v %s", choice, code)
	}
	if err := os.Remove(project); err != nil {
		t.Fatal(err)
	}
	settings(global, `{"defaultProvider":"kimi-coding"}`)
	if _, code := c.resolveScheduleModel(context.Background(), h.workspace, ""); code != "schedule_model_required" {
		t.Fatalf("partial native default must not select another provider: %s", code)
	}
}

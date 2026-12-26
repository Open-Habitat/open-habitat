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
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

func TestScheduleFallbackSelectionAndValidation(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	var mu sync.Mutex
	available := map[string]bool{
		"openai-codex/primary": true,
		"openai-codex/backup":  true,
		"anthropic/backup":     true,
		"kimi-coding/example":  true,
	}
	c.FixtureSetCatalogModel(func(provider, id, thinking string) (string, bool, error) {
		mu.Lock()
		defer mu.Unlock()
		return id, available[provider+"/"+id], nil
	})
	rules := &ruleSwitch{}
	rules.set(t, `"all"`, `true`)
	c.FixtureSetSiteRules(rules.read)
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	const primary, backup = "openai-codex/primary", "openai-codex/backup"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": backup}))
	if code != 200 {
		t.Fatalf("create with fallback: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	if got := out["schedule"].(map[string]any)["fallback_model"]; got != backup {
		t.Fatalf("created fallback: %v", got)
	}
	if code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Same", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": primary})); code != 400 || errCode(out) != "fallback_model_conflict" {
		t.Fatalf("same fallback accepted: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Missing", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": "openai-codex/missing"})); code != 400 || errCode(out) != "model_unavailable" {
		t.Fatalf("missing fallback accepted: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Chat", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": "kimi-coding/example"})); code != 409 || errCode(out) != ScheduleModelInteractiveOnly {
		t.Fatalf("chat-only fallback accepted: %d %v", code, out)
	}
	// A site rule that forbids the fallback's provider refuses it too.
	rules.set(t, `["openai-codex"]`, `true`)
	if code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Rule", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": "anthropic/backup"})); code != 409 || errCode(out) != "capability_off" {
		t.Fatalf("forbidden fallback accepted: %d %v", code, out)
	}
	rules.set(t, `"all"`, `true`)
	if code, out := h.agentSchedule(c, "PATCH", "/"+schID, "", `{"fallback_model":"anthropic/backup"}`); code != 200 || out["schedule"].(map[string]any)["fallback_model"] != "anthropic/backup" {
		t.Fatalf("update fallback: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "PATCH", "/"+schID, "", `{"model":"anthropic/backup"}`); code != 400 || errCode(out) != "fallback_model_conflict" {
		t.Fatalf("model equal to fallback accepted: %d %v", code, out)
	}
	if s := h.storedSchedules()[0]; s.Model != primary || s.FallbackModel != "anthropic/backup" {
		t.Fatalf("refused update changed selection: %+v", s)
	}
	if code, out := h.agentSchedule(c, "PATCH", "/"+schID, "", `{"fallback_model":""}`); code != 200 || out["schedule"].(map[string]any)["fallback_model"] != nil {
		t.Fatalf("clear fallback: %d %v", code, out)
	}
	// The person's action sets and clears it as well.
	browser := func(method, body string) (int, map[string]any) {
		w := httptest.NewRecorder()
		r := httptest.NewRequest(method, "http://unix"+SchedulesPath+"/"+schID, strings.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set(scheduleThinkingHeader, "1")
		c.SchedulesHandler().ServeHTTP(w, r)
		var out map[string]any
		if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
			t.Fatal(err)
		}
		return w.Code, out
	}
	if code, out := browser(http.MethodPost, `{"action":"set_fallback_model","fallback_model":"`+backup+`"}`); code != 200 || out["schedule"].(map[string]any)["fallback_model"] != backup {
		t.Fatalf("browser set fallback: %d %v", code, out)
	}
	if code, out := browser(http.MethodPost, `{"action":"set_fallback_model","fallback_model":""}`); code != 200 || out["schedule"].(map[string]any)["fallback_model"] != nil {
		t.Fatalf("browser clear fallback: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "GET", "", "", ""); code != 200 || out["schedules"].([]any)[0].(map[string]any)["fallback_model"] != nil {
		t.Fatalf("list after clear: %d %v", code, out)
	}
	// A browser of the previous version gets the closed old schedule shape.
	browser(http.MethodPost, `{"action":"set_fallback_model","fallback_model":"`+backup+`"}`)
	read := func(header string) string {
		t.Helper()
		w := httptest.NewRecorder()
		r := httptest.NewRequest(http.MethodGet, "http://unix"+SchedulesPath, nil)
		if header != "" {
			r.Header.Set(header, "1")
		}
		c.SchedulesHandler().ServeHTTP(w, r)
		if w.Code != 200 {
			t.Fatalf("schedules get: %d %s", w.Code, w.Body.String())
		}
		return w.Body.String()
	}
	if legacy := read(""); strings.Contains(legacy, `"fallback_model"`) || strings.Contains(legacy, `"fallback_thinking"`) {
		t.Fatalf("legacy schedules carried fallback fields: %s", legacy)
	}
	if current := read(scheduleThinkingHeader); !strings.Contains(current, `"fallback_model":"`+backup+`"`) {
		t.Fatalf("opted-in schedules lack fallback: %s", current)
	}
}

func TestScheduleFallbackFileLoadsOldAndDowngradesSafely(t *testing.T) {
	home := t.TempDir()
	dir := filepath.Join(home, ".local", "state", "open-habitat")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(dir, 0700); err != nil {
		t.Fatal(err)
	}
	const oldJSON = `{"schema_version":1,"schedules":[{"id":"sch_0123456789abcdef","name":"Old","workspace_id":"ws_example123","prompt":"Check.","every":"daily","time":"06:00","zone":"UTC","notify":"always","state":"active","next_at":"2026-12-26T06:00:00Z","new":false,"run_count":0,"created_by":{"at":"2026-12-20T10:00:00Z","what":"created"},"runs":[]}]}`
	if err := os.WriteFile(filepath.Join(dir, "schedules.json"), []byte(oldJSON), 0600); err != nil {
		t.Fatal(err)
	}
	loaded, err := readSchedules(home)
	if err != nil || len(loaded.Schedules) != 1 || loaded.Schedules[0].FallbackModel != "" {
		t.Fatalf("old schedule file: %+v %v", loaded, err)
	}
	now := time.Date(2026, 12, 25, 6, 0, 0, 0, time.UTC)
	s := loaded.Schedules[0]
	s.FallbackModel = "openai-codex/backup"
	s.RunCount = 1
	s.Runs = []scheduleRun{{N: 1, DueAt: stamp(now), StartedAt: stamp(now), EndedAt: stamp(now), State: "failed", Reason: "turn_error", Model: new("openai-codex/primary"), FallbackModel: new("openai-codex/backup"), FallbackReason: "provider_usage_limit"}}
	if err := saveSchedules(home, schedulesFile{Schedules: []schedule{s}}); err != nil {
		t.Fatal(err)
	}
	// An older Habitat's strict reader sees only the fields it knows.
	raw, err := os.ReadFile(filepath.Join(dir, "schedules.json"))
	if err != nil {
		t.Fatal(err)
	}
	var old struct {
		SchemaVersion int `json:"schema_version"`
		Schedules     []struct {
			ID          string   `json:"id"`
			Name        string   `json:"name"`
			WorkspaceID string   `json:"workspace_id"`
			Prompt      string   `json:"prompt"`
			Every       string   `json:"every"`
			On          []string `json:"on"`
			Day         int      `json:"day"`
			Time        string   `json:"time"`
			Zone        string   `json:"zone"`
			Model       string   `json:"model"`
			Notify      string   `json:"notify"`
			State       string   `json:"state"`
			New         bool     `json:"new"`
			CreatedBy   struct {
				At   string `json:"at"`
				What string `json:"what"`
			} `json:"created_by"`
			NextAt   string `json:"next_at"`
			RunCount int    `json:"run_count"`
			Runs     []struct {
				N         int     `json:"n"`
				DueAt     string  `json:"due_at"`
				StartedAt string  `json:"started_at"`
				EndedAt   string  `json:"ended_at"`
				State     string  `json:"state"`
				Reason    string  `json:"reason"`
				Model     *string `json:"model"`
			} `json:"runs"`
		} `json:"schedules"`
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&old); err != nil || len(old.Schedules) != 1 || old.Schedules[0].ID != s.ID || len(old.Schedules[0].Runs) != 1 {
		t.Fatalf("older reader rejected new file: %+v %v\n%s", old, err, raw)
	}
	if strings.Contains(string(raw), "fallback") {
		t.Fatalf("fallback leaked into schedules.json: %s", raw)
	}
	merged, err := readSchedules(home)
	if err != nil || len(merged.Schedules) != 1 || merged.Schedules[0].FallbackModel != s.FallbackModel {
		t.Fatalf("fallback not restored: %+v %v", merged, err)
	}
	if r := merged.Schedules[0].Runs[0]; r.FallbackModel == nil || *r.FallbackModel != *s.Runs[0].FallbackModel || r.FallbackReason != "provider_usage_limit" {
		t.Fatalf("run fallback not restored: %+v", r)
	}
	// The older Habitat deletes the schedule without knowing the sidecar: the
	// schedules still load and the orphan is ignored, then pruned on save.
	if err := os.WriteFile(filepath.Join(dir, "schedules.json"), []byte(`{"schema_version":1,"schedules":[]}`), 0600); err != nil {
		t.Fatal(err)
	}
	empty, err := readSchedules(home)
	if err != nil || len(empty.Schedules) != 0 {
		t.Fatalf("orphan sidecar broke old schedules: %+v %v", empty, err)
	}
	if err := saveSchedules(home, schedulesFile{Schedules: []schedule{}}); err != nil {
		t.Fatal(err)
	}
	aux, err := readScheduleFallbacks(mustOpenDir(t, dir))
	if err != nil || len(aux) != 0 {
		t.Fatalf("orphan not pruned: %+v %v", aux, err)
	}
}

func mustOpenDir(t *testing.T, dir string) *os.File {
	t.Helper()
	f, err := os.Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = f.Close() })
	return f
}

func TestScheduleFallbackAtStartWhenOwnModelIsUnavailable(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	var mu sync.Mutex
	available := map[string]bool{"openai-codex/primary": true, "openai-codex/backup": true}
	c.FixtureSetCatalogModel(func(provider, id, thinking string) (string, bool, error) {
		mu.Lock()
		defer mu.Unlock()
		return id, available[provider+"/"+id], nil
	})
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	const primary, backup = "openai-codex/primary", "openai-codex/backup"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": backup}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	basePrompts := len(h.prompts())
	mu.Lock()
	available[primary] = false
	mu.Unlock()
	reply, status, problem := c.runNow(schID, "person")
	if status != 0 {
		t.Fatalf("run now: %d %s", status, problem)
	}
	run := reply["run"].(map[string]any)
	if run["model"] != primary || run["fallback_model"] != backup || run["fallback_reason"] != "model_unavailable" || run["state"] != "running" {
		t.Fatalf("run record: %v", run)
	}
	agentID, _ := run["agent_id"].(string)
	if agentID == "" {
		t.Fatal("no run conversation")
	}
	child := strings.TrimPrefix(agentID, "pi:")
	h.eventually("run prompt reached Pi", func() bool { return len(h.prompts()) == basePrompts+1 })
	h.eventually("run turn settled", func() bool {
		_, v := h.status(c, child)
		return v.State == "idle"
	})
	c.mu.Lock()
	started := c.sessions[child]
	choice := started.startupChoice
	c.mu.Unlock()
	if choice == nil || choice.Provider+"/"+choice.Model != backup {
		t.Fatalf("conversation started with %+v, want %s", choice, backup)
	}
	c.settleRuns()
	stored := h.storedSchedules()[0]
	r := stored.Runs[len(stored.Runs)-1]
	if len(stored.Runs) != 1 || stored.RunCount != 1 || r.State != "done" || r.Model == nil || *r.Model != primary || r.FallbackModel == nil || *r.FallbackModel != backup || r.FallbackReason != "model_unavailable" {
		t.Fatalf("stored run: %+v", r)
	}
	// Neither model usable: the run fails naming both and the schedule stays
	// active, counting one failure.
	mu.Lock()
	available[backup] = false
	mu.Unlock()
	reply, status, problem = c.runNow(schID, "person")
	if status == 0 || problem != "model_unavailable" {
		t.Fatalf("run with neither model: %d %s %v", status, problem, reply)
	}
	stored = h.storedSchedules()[0]
	r = stored.Runs[len(stored.Runs)-1]
	if stored.State != "active" || stored.RunCount != 2 || r.State != "failed" || r.Reason != "model_unavailable" || r.Model == nil || *r.Model != primary || r.FallbackModel == nil || *r.FallbackModel != backup || r.FallbackReason != "model_unavailable" {
		t.Fatalf("failed run did not name both: %+v", stored)
	}
	list, _, _ := c.listSchedules("", maxScheduleRuns, false)
	b, _ := json.Marshal(list)
	validateAgainstSchema(t, "agent-schedule.schema.json", "", b)
}

func TestScheduleFallbackAfterRefusedFirstTurnInSameConversation(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("prompt-refuse-model", "openai-codex/primary")
	h.setFile("prompt-refuse-twice", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	const primary, backup = "openai-codex/primary", "openai-codex/backup"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": backup}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	basePrompts := len(h.prompts())
	reply, status, problem := c.runNow(schID, "person")
	if status != 0 {
		t.Fatalf("run now: %d %s", status, problem)
	}
	run := reply["run"].(map[string]any)
	agentID := run["agent_id"].(string)
	child := strings.TrimPrefix(agentID, "pi:")
	h.eventually("first prompt reached Pi", func() bool { return len(h.prompts()) == basePrompts+1 })
	h.eventually("refused turn settled", func() bool {
		_, v := h.status(c, child)
		return v.State == "idle"
	})
	c.settleRuns()
	stored := h.storedSchedules()[0]
	if len(stored.Runs) != 1 || stored.RunCount != 1 || stored.Runs[0].State != "running" {
		t.Fatalf("fallback did not stay on the same run: %+v", stored)
	}
	r := stored.Runs[0]
	if r.Model == nil || *r.Model != primary || r.FallbackModel == nil || *r.FallbackModel != backup || r.FallbackReason != "provider_usage_limit" {
		t.Fatalf("recorded fallback: %+v", r)
	}
	h.eventually("fallback instruction reached the same Pi", func() bool { return len(h.prompts()) == basePrompts+2 })
	h.eventually("fallback turn settled", func() bool {
		_, v := h.status(c, child)
		return v.State == "idle"
	})
	c.mu.Lock()
	started := c.sessions[child]
	choice := started.startupChoice
	conversations := len(c.sessions)
	c.mu.Unlock()
	if choice == nil || choice.Provider+"/"+choice.Model != backup {
		t.Fatalf("conversation model: %+v", choice)
	}
	if conversations != 2 {
		t.Fatalf("fallback started another conversation: %d sessions", conversations)
	}
	prompts := h.prompts()[basePrompts:]
	if len(prompts) != 2 || prompts[0] != prompts[1] || !strings.Contains(prompts[0], "<scheduled-run ") {
		t.Fatalf("prompts: %#v", prompts)
	}
	c.settleRuns()
	stored = h.storedSchedules()[0]
	r = stored.Runs[0]
	if stored.State != "active" || len(stored.Runs) != 1 || r.State != "done" || r.AgentID != agentID || r.FallbackModel == nil || *r.FallbackModel != backup || r.FallbackReason != "provider_usage_limit" {
		t.Fatalf("fallback run outcome: %+v", stored)
	}
	b, _ := json.Marshal(map[string]any{"schema_version": 1, "schedule": scheduleView(stored), "runs": runsView(stored, maxScheduleRuns, false)})
	validateAgainstSchema(t, "agent-schedule.schema.json", "", b)
}

func TestScheduleFallbackDoesNotTakeOverAfterOutput(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("prompt-refuse-model", "openai-codex/primary")
	h.setFile("prompt-refuse-output", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	const primary, backup = "openai-codex/primary", "openai-codex/backup"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": backup}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	basePrompts := len(h.prompts())
	reply, status, problem := c.runNow(schID, "person")
	if status != 0 {
		t.Fatalf("run now: %d %s", status, problem)
	}
	child := strings.TrimPrefix(reply["run"].(map[string]any)["agent_id"].(string), "pi:")
	h.eventually("refused turn settled", func() bool {
		_, v := h.status(c, child)
		return v.State == "idle"
	})
	c.settleRuns()
	stored := h.storedSchedules()[0]
	r := stored.Runs[0]
	if stored.State != "active" || r.State != "failed" || r.Reason != "turn_error" || r.FallbackModel != nil || r.FallbackReason != "" || len(h.prompts()) != basePrompts+1 {
		t.Fatalf("fallback ran after output: %+v prompts=%d", r, len(h.prompts()))
	}
}

func TestScheduleFallbackRespectsSiteRuleForOwnModel(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	rules := &ruleSwitch{}
	c.FixtureSetSiteRules(rules.read)
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	const primary, backup = "openai-codex/primary", "anthropic/backup"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": backup}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	basePrompts := len(h.prompts())
	rules.set(t, `["anthropic"]`, `true`)
	if reply, status, code := c.runNow(schID, "person"); status != 409 || code != siterules.CapabilityOff || reply["refusal"] == nil {
		t.Fatalf("rule did not skip: %v %d %s", reply, status, code)
	}
	stored := h.storedSchedules()[0]
	r := stored.Runs[0]
	if stored.State != "active" || r.State != "skipped" || r.Reason != siterules.CapabilityOff || r.FallbackModel != nil {
		t.Fatalf("site rule went round with fallback: %+v", stored)
	}
	if len(h.prompts()) != basePrompts {
		t.Fatalf("a rule-paused run reached Pi: %d", len(h.prompts())-basePrompts)
	}
}

func TestScheduleFallbackBecomingUnusableDoesNotStopSchedule(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	var mu sync.Mutex
	available := map[string]bool{"openai-codex/primary": true, "anthropic/backup": true}
	c.FixtureSetCatalogModel(func(provider, id, thinking string) (string, bool, error) {
		mu.Lock()
		defer mu.Unlock()
		return id, available[provider+"/"+id], nil
	})
	rules := &ruleSwitch{}
	rules.set(t, `"all"`, `true`)
	c.FixtureSetSiteRules(rules.read)
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	const primary, backup = "openai-codex/primary", "anthropic/backup"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": backup}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	basePrompts := len(h.prompts())
	// Later the primary becomes unavailable and a site rule forbids the
	// fallback's provider. The fallback is not used and the schedule stays
	// active, counting one failed run.
	mu.Lock()
	available[primary] = false
	mu.Unlock()
	rules.set(t, `["openai-codex"]`, `true`)
	reply, status, problem := c.runNow(schID, "person")
	if status == 0 || problem != "model_unavailable" {
		t.Fatalf("unusable fallback run: %d %s %v", status, problem, reply)
	}
	stored := h.storedSchedules()[0]
	r := stored.Runs[0]
	if stored.State != "active" || len(stored.Runs) != 1 || r.State != "failed" || r.Reason != "model_unavailable" || r.FallbackModel == nil || *r.FallbackModel != backup || r.FallbackReason != "model_unavailable" {
		t.Fatalf("fallback pause or wrong record: %+v", stored)
	}
	if len(h.prompts()) != basePrompts {
		t.Fatalf("forbidden fallback reached Pi: %d", len(h.prompts())-basePrompts)
	}
}

func TestScheduleFallbackValidationOnlyChecksWhatChanges(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	var mu sync.Mutex
	available := map[string]bool{"openai-codex/primary": true, "openai-codex/backup": true, "openai-codex/schedule-fixture": true}
	c.FixtureSetCatalogModel(func(provider, id, thinking string) (string, bool, error) {
		mu.Lock()
		defer mu.Unlock()
		return id, available[provider+"/"+id], nil
	})
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	const primary, backup = "openai-codex/primary", "openai-codex/backup"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	// Setting a fallback works while the own model is unavailable; clearing
	// it works too.
	mu.Lock()
	available[primary] = false
	mu.Unlock()
	if code, out := h.agentSchedule(c, "PATCH", "/"+schID, "", `{"fallback_model":"`+backup+`"}`); code != 200 || out["schedule"].(map[string]any)["fallback_model"] != backup {
		t.Fatalf("set fallback with unavailable own model: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "PATCH", "/"+schID, "", `{"fallback_model":""}`); code != 200 {
		t.Fatalf("clear fallback with unavailable own model: %d %v", code, out)
	}
	// A fallback that later becomes unusable does not stop resuming the
	// schedule when its own model is fine.
	mu.Lock()
	available[primary] = true
	mu.Unlock()
	if code, out := h.agentSchedule(c, "PATCH", "/"+schID, "", `{"fallback_model":"`+backup+`"}`); code != 200 {
		t.Fatalf("set fallback: %d %v", code, out)
	}
	if _, status, code := c.personSchedule(context.Background(), schID, "pause"); status != 0 {
		t.Fatalf("pause: %d %s", status, code)
	}
	mu.Lock()
	available[backup] = false
	mu.Unlock()
	if _, status, code := c.personSchedule(context.Background(), schID, "resume"); status != 0 {
		t.Fatalf("resume with unusable fallback: %d %s", status, code)
	}
	// Resuming a schedule whose inherited model now equals its fallback is
	// allowed: only a selection change checks that conflict.
	mu.Lock()
	available[backup] = true
	mu.Unlock()
	code, out = h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Inherited", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "fallback_model": backup}))
	if code != 200 {
		t.Fatalf("create inherited fallback: %d %v", code, out)
	}
	inheritedID := out["schedule"].(map[string]any)["id"].(string)
	choice := piStartupChoice{Provider: "openai-codex", Model: "backup", Thinking: "off"}
	if _, err := applyPreferences(h.root, preferencesWrite{WorkspaceModel: &workspaceModelChange{id: h.workspace, choice: &choice}}); err != nil {
		t.Fatal(err)
	}
	if code, out := h.agentSchedule(c, "PATCH", "/"+inheritedID, "", `{"state":"paused"}`); code != 200 {
		t.Fatalf("pause inherited: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "PATCH", "/"+inheritedID, "", `{"state":"active"}`); code != 200 {
		t.Fatalf("resume inherited model equal fallback: %d %v", code, out)
	}
}

func TestScheduleFallbackStopsForAbortedTurn(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("prompt-refuse-model", "openai-codex/primary")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	const primary, backup = "openai-codex/primary", "openai-codex/backup"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": backup}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	basePrompts := len(h.prompts())
	reply, status, problem := c.runNow(schID, "person")
	if status != 0 {
		t.Fatalf("run now: %d %s", status, problem)
	}
	child := strings.TrimPrefix(reply["run"].(map[string]any)["agent_id"].(string), "pi:")
	h.eventually("refused turn settled", func() bool {
		_, v := h.status(c, child)
		return v.State == "idle"
	})
	// The person stopped the turn while Pi waited to retry: no fallback.
	c.mu.Lock()
	c.sessions[child].runAborted = true
	c.mu.Unlock()
	c.settleRuns()
	stored := h.storedSchedules()[0]
	r := stored.Runs[0]
	if r.State != "failed" || r.Reason != "turn_error" || r.FallbackModel != nil || len(h.prompts()) != basePrompts+1 {
		t.Fatalf("aborted turn got fallback: %+v prompts=%d", r, len(h.prompts())-basePrompts)
	}
}

func TestScheduleFallbackDoesNotNameUntriedFallbackWhenConversationGone(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("prompt-refuse-model", "openai-codex/primary")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	const primary, backup = "openai-codex/primary", "openai-codex/backup"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": backup}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	basePrompts := len(h.prompts())
	reply, status, problem := c.runNow(schID, "person")
	if status != 0 {
		t.Fatalf("run now: %d %s", status, problem)
	}
	child := strings.TrimPrefix(reply["run"].(map[string]any)["agent_id"].(string), "pi:")
	h.eventually("refused turn settled", func() bool {
		_, v := h.status(c, child)
		return v.State == "idle"
	})
	// No live handle after a restart: the run fails without naming a
	// fallback it never tried.
	c.mu.Lock()
	delete(c.sessions, child)
	c.mu.Unlock()
	c.settleRuns()
	stored := h.storedSchedules()[0]
	r := stored.Runs[0]
	if r.State != "failed" || r.Reason != "turn_error" || r.FallbackModel != nil || r.FallbackReason != "" || len(h.prompts()) != basePrompts+1 {
		t.Fatalf("untried fallback was recorded: %+v", r)
	}
}

func TestScheduleFallbackRespectsRunsSwitchAtRetry(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("prompt-refuse-model", "openai-codex/primary")
	c, stop := h.daemon()
	defer stop()
	var off atomic.Bool
	c.FixtureSetSiteRules(func() (siterules.Snapshot, error) {
		limit := json.RawMessage(`20`)
		if off.Load() {
			limit = json.RawMessage(`0`)
		}
		d := siterules.EmptyDeclarations()
		d.Entries = append(d.Entries,
			siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.ScheduledRuns}, Value: limit},
			siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.AIProviders}, Value: json.RawMessage(`"all"`)},
			siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.AIOwnKeys}, Value: json.RawMessage(`true`)},
		)
		facts, err := siterules.Resolve(d, siterules.EmptyBrowser())
		return siterules.Snapshot{Version: siterules.Version, Revision: 1, Entries: facts}, err
	})
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	const primary, backup = "openai-codex/primary", "openai-codex/backup"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": backup}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	basePrompts := len(h.prompts())
	reply, status, problem := c.runNow(schID, "person")
	if status != 0 {
		t.Fatalf("run now: %d %s", status, problem)
	}
	child := strings.TrimPrefix(reply["run"].(map[string]any)["agent_id"].(string), "pi:")
	h.eventually("refused turn settled", func() bool {
		_, v := h.status(c, child)
		return v.State == "idle"
	})
	off.Store(true)
	c.settleRuns()
	stored := h.storedSchedules()[0]
	r := stored.Runs[0]
	if r.State != "failed" || r.Reason != "turn_error" || r.FallbackModel != nil || len(h.prompts()) != basePrompts+1 {
		t.Fatalf("turned-off scheduled runs still resent: %+v prompts=%d", r, len(h.prompts())-basePrompts)
	}
}

func TestScheduleFallbackRespectsGateAndOwnModelRuleAtRetry(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("prompt-refuse-model", "openai-codex/primary")
	c, stop := h.daemon()
	defer stop()
	rules := &ruleSwitch{}
	rules.set(t, `"all"`, `true`)
	c.FixtureSetSiteRules(rules.read)
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	const primary, backup = "openai-codex/primary", "anthropic/backup"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Check", map[string]any{"every": "daily", "on": nil, "time": "06:00", "zone": "UTC", "model": primary, "fallback_model": backup}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	basePrompts := len(h.prompts())
	reply, status, problem := c.runNow(schID, "person")
	if status != 0 {
		t.Fatalf("run now: %d %s", status, problem)
	}
	child := strings.TrimPrefix(reply["run"].(map[string]any)["agent_id"].(string), "pi:")
	h.eventually("refused turn settled", func() bool {
		_, v := h.status(c, child)
		return v.State == "idle"
	})
	// The site now forbids the schedule's own provider: no fallback goes
	// round that rule.
	rules.set(t, `["anthropic"]`, `true`)
	c.settleRuns()
	stored := h.storedSchedules()[0]
	r := stored.Runs[0]
	if r.State != "failed" || r.FallbackModel != nil || len(h.prompts()) != basePrompts+1 {
		t.Fatalf("own-model rule went round with fallback: %+v", r)
	}
}

func TestScheduleFallbackScanHandlesProviderErrorText(t *testing.T) {
	const at = "2026-12-25T06:00:00Z"
	line := func(id, parent, role, stop string, content json.RawMessage, message map[string]any) string {
		m := map[string]any{"role": role, "provider": "claude-bridge", "model": "claude-example", "content": content}
		for k, v := range message {
			m[k] = v
		}
		b, _ := json.Marshal(map[string]any{"type": "message", "id": id, "parentId": parent, "timestamp": at, "message": m})
		return string(b)
	}
	claudeNotice := "You've hit your limit · resets 6:30pm"
	claudeError := "Claude quota exceeded — rate limit (five_hour) — resets 2030-01-01T00:00:00Z: " + claudeNotice
	header := `{"type":"session","version":3,"id":"11111111-1111-4111-8111-111111111111","cwd":"/synthetic"}`
	user := line("aabbcc00", "", "user", "", json.RawMessage(`"Do the work"`), nil)
	noticeText, _ := json.Marshal([]map[string]string{{"type": "text", "text": claudeNotice}})
	notice := line("aabbcc01", "aabbcc00", "assistant", "error", noticeText, map[string]any{"stopReason": "error", "errorMessage": claudeError})
	scan := scanBranchStream(strings.NewReader(strings.Join([]string{header, user, notice}, "\n")+"\n"), true)
	if !scan.turnError || scan.producedOutput || scan.finalFailure == nil || scan.finalFailure.Cause != "provider_usage_limit" {
		t.Fatalf("Claude notice counted as output: turnError=%v produced=%v failure=%+v", scan.turnError, scan.producedOutput, scan.finalFailure)
	}
	partialText, _ := json.Marshal([]map[string]string{{"type": "text", "text": "I have started the work"}})
	partial := line("aabbcc02", "aabbcc00", "assistant", "error", partialText, map[string]any{"stopReason": "error", "errorMessage": claudeError})
	scan = scanBranchStream(strings.NewReader(strings.Join([]string{header, user, partial}, "\n")+"\n"), true)
	if !scan.turnError || !scan.producedOutput {
		t.Fatalf("partial text on failed reply was not output: turnError=%v produced=%v", scan.turnError, scan.producedOutput)
	}
}

func TestScheduleFallbackRecognizesGeminiRateLimitEnvelope(t *testing.T) {
	at := time.Date(2026, 12, 25, 6, 0, 0, 0, time.UTC)
	const envelope = `{"error":{"code":429,"message":"synthetic","status":"RESOURCE_EXHAUSTED"}}`
	for _, text := range []string{envelope, "got status: RESOURCE_EXHAUSTED. " + envelope} {
		fact := scheduleFailureFromProvider("google", "gemini-example", text, at)
		if fact == nil || fact.Cause != "provider_rate_limit" || fact.Model != "google/gemini-example" {
			t.Fatalf("Gemini rate limit not recognized for %q: %+v", text, fact)
		}
	}
}

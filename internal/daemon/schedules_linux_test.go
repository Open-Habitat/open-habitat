//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/scheduleblock"
)

func mustLoc(t *testing.T, name string) *time.Location {
	t.Helper()
	loc, err := time.LoadLocation(name)
	if err != nil {
		t.Skip("no zone data: " + name)
	}
	return loc
}

// A schedule's time is a wall-clock time in its zone: Monday 6.00 stays
// 6.00 across daylight saving, and each cadence finds its next day.
func TestScheduleCadenceNext(t *testing.T) {
	hel := mustLoc(t, "Europe/Helsinki")
	// Saturday 24.10.2026 12.00; summer time ends on Sunday 25.10.
	from := time.Date(2026, 10, 24, 12, 0, 0, 0, hel)
	for _, c := range []struct {
		k    cadence
		want time.Time
	}{
		{cadence{Every: "weekly", On: []string{"mon"}, Time: "06:00", Zone: "Europe/Helsinki"}, time.Date(2026, 10, 26, 6, 0, 0, 0, hel)},
		{cadence{Every: "daily", Time: "11:00", Zone: "Europe/Helsinki"}, time.Date(2026, 10, 25, 11, 0, 0, 0, hel)},
		{cadence{Every: "daily", Time: "13:00", Zone: "Europe/Helsinki"}, time.Date(2026, 10, 24, 13, 0, 0, 0, hel)},
		{cadence{Every: "weekdays", Time: "07:30", Zone: "Europe/Helsinki"}, time.Date(2026, 10, 26, 7, 30, 0, 0, hel)},
		{cadence{Every: "monthly", Day: 1, Time: "08:00", Zone: "Europe/Helsinki"}, time.Date(2026, 11, 1, 8, 0, 0, 0, hel)},
		{cadence{Every: "weekly", On: []string{"fri", "sat"}, Time: "16:00", Zone: "Europe/Helsinki"}, time.Date(2026, 10, 24, 16, 0, 0, 0, hel)},
	} {
		if !c.k.valid() {
			t.Fatalf("invalid %+v", c.k)
		}
		if got := c.k.next(from); !got.Equal(c.want) {
			t.Fatalf("%+v: next %v, want %v", c.k, got, c.want)
		}
	}
	// Two weeks of Mondays keep the wall clock while the offset changes.
	k := cadence{Every: "weekly", On: []string{"mon"}, Time: "06:00", Zone: "Europe/Helsinki"}
	first := k.next(time.Date(2026, 10, 13, 7, 0, 0, 0, hel))
	second := k.next(first)
	if first.In(hel).Hour() != 6 || second.In(hel).Hour() != 6 || second.Sub(first) != 7*24*time.Hour+time.Hour {
		t.Fatalf("across DST: %v %v", first, second)
	}
	for _, bad := range []cadence{
		{Every: "hourly", Time: "06:00", Zone: "UTC"},
		{Every: "weekly", Time: "06:00", Zone: "UTC"},
		{Every: "weekly", On: []string{"mon", "mon"}, Time: "06:00", Zone: "UTC"},
		{Every: "monthly", Day: 29, Time: "06:00", Zone: "UTC"},
		{Every: "daily", Time: "24:00", Zone: "UTC"},
		{Every: "daily", Time: "06:00", Zone: "Mars/Olympus"},
		{Every: "daily", Day: 3, Time: "06:00", Zone: "UTC"},
	} {
		if bad.valid() {
			t.Fatalf("accepted %+v", bad)
		}
	}
	if w := k.words(); w != "every Monday at 06:00 Europe/Helsinki" {
		t.Fatalf("words %q", w)
	}
}

func (h *heldHarness) scheduledRunsOn(on bool) {
	h.t.Helper()
	dir := filepath.Join(h.root, ".config", "open-habitat")
	if err := os.MkdirAll(dir, 0700); err != nil {
		h.t.Fatal(err)
	}
	b, _ := json.Marshal(map[string]any{"engine": "codemirror6", "experimental": map[string]bool{ScheduledRunsFeature: on}})
	if err := os.WriteFile(filepath.Join(dir, "preferences.json"), b, 0600); err != nil {
		h.t.Fatal(err)
	}
}

func (h *heldHarness) agentSchedule(c *ConversationController, method, path, query, body string) (int, map[string]any) {
	h.t.Helper()
	target := "http://unix" + AgentSchedulesPath + path
	if query != "" {
		target += "?" + query
	}
	r := httptest.NewRequest(method, target, strings.NewReader(body))
	if body == "" {
		r = httptest.NewRequest(method, target, nil)
	}
	w := httptest.NewRecorder()
	c.agentSchedules(w, r)
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

func (h *heldHarness) storedSchedules() []schedule {
	h.t.Helper()
	value, err := readSchedules(h.root)
	if err != nil {
		h.t.Fatal(err)
	}
	return value.Schedules
}

func scheduleBodyJSON(name string, extra map[string]any) string {
	body := map[string]any{"name": name, "prompt": "Check the README and screenshots.", "every": "weekly", "on": []string{"mon"}, "time": "06:00", "zone": "Europe/Helsinki"}
	for k, v := range extra {
		if v == nil {
			delete(body, k)
		} else {
			body[k] = v
		}
	}
	b, _ := json.Marshal(body)
	return string(b)
}

// An agent creates a schedule from its own conversation; a repeat with the
// same key is the same schedule; the person's switch, the site's switch and
// the maximum refuse; any of the person's agents and the person's terminal
// may change and delete it, and each change records its conversation.
func TestScheduleAgentCommandsGateAndLimits(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	c.site = func() (siteFacts, error) { return siteFacts{MaxSchedules: 2}, nil }
	id := h.create(c)
	h.converse(c, id, "Tarkista README joka maanantai", heldA)
	cur := h.current(c, id)

	if code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("README-tarkistus", nil)); code != 409 || errCode(out) != "feature_disabled" {
		t.Fatalf("switch off: %d %v", code, out)
	}
	h.scheduledRunsOn(true)
	for _, bad := range []string{
		scheduleBodyJSON(`quo"te`, nil),
		scheduleBodyJSON("x", map[string]any{"every": "hourly"}),
		scheduleBodyJSON("x", map[string]any{"on": nil}),
		scheduleBodyJSON("x", map[string]any{"prompt": " "}),
		scheduleBodyJSON("x", map[string]any{"zone": "Mars/Olympus"}),
		scheduleBodyJSON("x", map[string]any{"notify": "sometimes"}),
		scheduleBodyJSON("x", map[string]any{"state": "paused"}),
		`{"name":"x","extra":1}`,
	} {
		if code, out := h.agentSchedule(c, "POST", "", cur, bad); code != 400 {
			t.Fatalf("%s: %d %v", bad, code, out)
		}
	}
	// Outside a conversation nothing records the maker: refused.
	if code, _ := h.agentSchedule(c, "POST", "", "", scheduleBodyJSON("x", nil)); code != 409 {
		t.Fatalf("no context: %d", code)
	}
	key := "22222222-2222-4222-8222-222222222222"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("README-tarkistus", map[string]any{"idempotency_key": key}))
	if code != 200 || out["kind"] != "schedule_changed" || out["action"] != "created" || out["replayed"] != false {
		t.Fatalf("create: %d %v", code, out)
	}
	made := out["schedule"].(map[string]any)
	schID := made["id"].(string)
	if made["new"] != true || made["workspace_id"] != h.workspace || made["next_run_at"] == nil || made["created_by"].(map[string]any)["agent_id"] != "pi:"+id || made["cadence_text"] != "every Monday at 06:00 Europe/Helsinki" {
		t.Fatalf("made %v", made)
	}
	if next := mustTime(t, made["next_run_at"].(string)).In(mustLoc(t, "Europe/Helsinki")); next.Weekday() != time.Monday || next.Hour() != 6 {
		t.Fatalf("next %v", next)
	}
	if code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("README-tarkistus", map[string]any{"idempotency_key": key})); code != 200 || out["replayed"] != true || out["schedule"].(map[string]any)["id"] != schID {
		t.Fatalf("replay: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Toinen", map[string]any{"idempotency_key": key})); code != 409 || errCode(out) != "idempotency_conflict" {
		t.Fatalf("conflict: %d %v", code, out)
	}
	info, err := os.Stat(filepath.Join(h.root, ".local/state/open-habitat/schedules.json"))
	if err != nil || info.Mode().Perm() != 0600 {
		t.Fatalf("file: %v %v", err, info)
	}
	if code, _ := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Viikkokooste", map[string]any{"every": "daily", "on": nil})); code != 200 {
		t.Fatalf("second: %d", code)
	}
	if code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Kolmas", nil)); code != 409 || errCode(out) != "schedule_limit_reached" {
		t.Fatalf("limit: %d %v", code, out)
	}
	// From the person's terminal (no context): pause, then the limit
	// allows a third, and resuming the paused one is refused.
	code, out = h.agentSchedule(c, "PATCH", "/"+schID, "", `{"state":"paused"}`)
	if code != 200 || out["action"] != "paused" || out["schedule"].(map[string]any)["paused_by"] != "agent" {
		t.Fatalf("pause: %d %v", code, out)
	}
	if code, _ := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Kolmas", nil)); code != 200 {
		t.Fatalf("third after pause: %d", code)
	}
	if code, out := h.agentSchedule(c, "PATCH", "/"+schID, cur, `{"state":"active"}`); code != 409 || errCode(out) != "schedule_limit_reached" {
		t.Fatalf("resume over limit: %d %v", code, out)
	}
	// An agent moves it to Tuesdays: the change names its conversation.
	code, out = h.agentSchedule(c, "PATCH", "/"+schID, cur, `{"on":["tue"],"time":"07:00"}`)
	changed, _ := out["schedule"].(map[string]any)
	if code != 200 || changed["changed_by"].(map[string]any)["agent_id"] != "pi:"+id || changed["time"] != "07:00" {
		t.Fatalf("update: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "PATCH", "/"+schID, cur, `{"every":"monthly"}`); code != 400 {
		t.Fatalf("monthly without day: %d %v", code, out)
	}
	code, out = h.agentSchedule(c, "GET", "", "", "")
	if code != 200 || len(out["schedules"].([]any)) != 3 || out["enabled"] != true || out["limits"].(map[string]any)["max_active"].(float64) != 2 {
		t.Fatalf("list: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "GET", "", "workspace_id=ws_nothing-here-1", ""); code != 200 || len(out["schedules"].([]any)) != 0 {
		t.Fatalf("list filtered: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "DELETE", "/"+schID, cur, ""); code != 200 || out["action"] != "deleted" {
		t.Fatalf("delete: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "GET", "/"+schID, "", ""); code != 404 || errCode(out) != "schedule_not_found" {
		t.Fatalf("show deleted: %d %v", code, out)
	}
	// The administrator's switch turns it off for everyone. The changes
	// above still move the timers on their own goroutines, which read the
	// site's facts: let them end before the fixture changes.
	c.wakeWork.Wait()
	c.site = func() (siteFacts, error) { return siteFacts{ScheduledRunsOff: true}, nil }
	if code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Neljäs", nil)); code != 409 || errCode(out) != "site_disabled" {
		t.Fatalf("site off: %d %v", code, out)
	}
	if code, out := h.agentSchedule(c, "GET", "", "", ""); code != 200 || out["enabled"] != false || out["disabled_reason"] != "site_disabled" {
		t.Fatalf("list site off: %d %v", code, out)
	}
}

// fakeRuns stands in for starting a run's conversation and reading its
// outcome.
type fakeRuns struct {
	mu       sync.Mutex
	started  []scheduleRun
	outcome  string
	problem  string
	sequence int
}

func (f *fakeRuns) start(s schedule, r scheduleRun) (string, string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.started = append(f.started, r)
	f.sequence++
	if f.problem != "" {
		return "", f.problem
	}
	return "pi:00000000-0000-4000-8000-" + strings.Repeat("0", 11) + string(rune('0'+f.sequence%10)), ""
}

func (f *fakeRuns) outcomeOf(string) (string, string, string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.outcome == "" || f.outcome == "running" {
		return "running", "", ""
	}
	reason := ""
	if f.outcome == "failed" {
		reason = "turn_error"
	}
	return f.outcome, reason, time.Now().UTC().Format(time.RFC3339Nano)
}

// Firing: a run due while the daemon was down is made up for once, late,
// within a day, and the misses before it are recorded as skipped and name
// it; a run due while the previous one still goes is skipped; three
// failures in a row pause the schedule.
func TestScheduleFiringMissedRunsAndFailures(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	h.scheduledRunsOn(true)
	id := h.create(c)
	h.converse(c, id, "Joka päivä", heldA)
	cur := h.current(c, id)
	hel := mustLoc(t, "Europe/Helsinki")
	var clockMu sync.Mutex
	now := time.Date(2026, 11, 20, 12, 0, 0, 0, hel)
	c.wakeClock = func() time.Time { clockMu.Lock(); defer clockMu.Unlock(); return now }
	setNow := func(t time.Time) { clockMu.Lock(); now = t; clockMu.Unlock() }
	fake := &fakeRuns{outcome: "running"}
	c.scheduleStart, c.runOutcomeOf = fake.start, fake.outcomeOf
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Varmuuskopiot", map[string]any{"every": "daily", "on": nil, "time": "03:00"}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	// Down from Friday noon until Monday 23.11. at 4.00: Saturday's and
	// Sunday's 3.00 are skipped and Monday's runs late.
	setNow(time.Date(2026, 11, 23, 4, 0, 0, 0, hel))
	if n := c.processDueSchedules(context.Background()); n != 1 {
		t.Fatalf("fired %d", n)
	}
	s := h.storedSchedules()[0]
	if len(s.Runs) != 3 || s.Runs[0].State != "skipped" || s.Runs[0].Reason != "missed" || s.Runs[1].CatchUp != 1 || s.Runs[2].N != 1 || s.Runs[2].State != "running" || s.Runs[2].AgentID == "" {
		t.Fatalf("catch-up: %+v", s.Runs)
	}
	if v := runView(s.Runs[2]); v["late_seconds"] == nil {
		t.Fatalf("late not marked: %v", v)
	}
	if next := parseStamp(s.NextAt).In(hel); next.Day() != 24 || next.Hour() != 3 {
		t.Fatalf("next %v", next)
	}
	// Still running at the next due time: skipped, never stacked.
	setNow(time.Date(2026, 11, 24, 3, 10, 0, 0, hel))
	if n := c.processDueSchedules(context.Background()); n != 0 {
		t.Fatalf("stacked %d", n)
	}
	s = h.storedSchedules()[0]
	if last := s.Runs[len(s.Runs)-1]; last.State != "skipped" || last.Reason != "previous_running" {
		t.Fatalf("not skipped: %+v", last)
	}
	// It fails, and so do the next two: the schedule pauses itself.
	fake.mu.Lock()
	fake.outcome = "failed"
	fake.mu.Unlock()
	for day := 25; day <= 26; day++ {
		setNow(time.Date(2026, 11, day, 3, 10, 0, 0, hel))
		if n := c.processDueSchedules(context.Background()); n != 1 {
			t.Fatalf("day %d fired %d", day, n)
		}
	}
	setNow(time.Date(2026, 11, 26, 3, 20, 0, 0, hel))
	c.settleRuns()
	s = h.storedSchedules()[0]
	if s.State != "paused_after_failures" || s.PausedBy != "failures" || s.failuresInARow() != 3 || s.NextAt != "" {
		t.Fatalf("not paused: %s %s %+v", s.State, s.PausedBy, s.Runs)
	}
	// The person resumes: the count starts afresh and the next run is
	// tomorrow's, not a catch-up of the paused days.
	if _, status, _ := c.personSchedule(schID, "resume"); status != 0 {
		t.Fatalf("resume %d", status)
	}
	s = h.storedSchedules()[0]
	if s.State != "active" || s.failuresInARow() != 0 || parseStamp(s.NextAt).In(hel).Day() != 27 {
		t.Fatalf("resumed: %+v", s)
	}
	// A week away: the misses are recorded, at most ten, and the latest
	// due run is made up for once.
	fake.mu.Lock()
	fake.outcome = "running"
	fake.mu.Unlock()
	setNow(time.Date(2026, 12, 5, 12, 0, 0, 0, hel))
	before := len(h.storedSchedules()[0].Runs)
	if n := c.processDueSchedules(context.Background()); n != 1 {
		t.Fatalf("week away fired %d", n)
	}
	s = h.storedSchedules()[0]
	if added := len(s.Runs) - before; added != 9 || s.Runs[len(s.Runs)-2].CatchUp != s.RunCount {
		t.Fatalf("week away: %d %+v", added, s.Runs[len(s.Runs)-2])
	}
	// Run now while paused works and does not move the next run; a second
	// while it runs is refused.
	fake.mu.Lock()
	fake.outcome = "done"
	fake.mu.Unlock()
	c.settleRuns()
	if _, status, _ := c.personSchedule(schID, "pause"); status != 0 {
		t.Fatal("pause")
	}
	fake.mu.Lock()
	fake.outcome = "running"
	fake.mu.Unlock()
	reply, status, code2 := c.runNow(schID, "person")
	if status != 0 || reply["run"].(map[string]any)["trigger"] != "person" {
		t.Fatalf("run now: %d %s %v", status, code2, reply)
	}
	if _, status, code := c.runNow(schID, "person"); status != 409 || code != "run_in_progress" {
		t.Fatalf("second run now: %d %s", status, code)
	}
	// While the run is open the daemon looks again each minute, but the
	// person's user timer is not rewritten for it: nothing else is due.
	if next, timer := c.nextWakes(); next.IsZero() || !timer.IsZero() {
		t.Fatalf("open run: next %v, user timer %v", next, timer)
	}
	// The workspace gone: the run fails and the schedule pauses.
	fake.mu.Lock()
	fake.outcome, fake.problem = "done", "workspace_missing"
	fake.mu.Unlock()
	c.settleRuns()
	if _, status, _ := c.personSchedule(schID, "resume"); status != 0 {
		t.Fatal("resume")
	}
	setNow(parseStamp(h.storedSchedules()[0].NextAt).Add(4 * time.Minute))
	c.processDueSchedules(context.Background())
	s = h.storedSchedules()[0]
	if s.State != "paused_after_failures" || s.PausedBy != "workspace" {
		t.Fatalf("workspace gone: %s %s", s.State, s.PausedBy)
	}
	// Every state above is on the wire as the contract says.
	list, _, _ := c.listSchedules("", maxScheduleRuns)
	b, _ := json.Marshal(list)
	validateAgainstSchema(t, "agent-schedule.schema.json", "", b)
	// The shared wake timer looks at schedules: nothing due while paused.
	if next := c.nextScheduleWake(now); !next.IsZero() {
		t.Fatalf("next while paused %v", next)
	}
}

// A run starts a real conversation: its first message is the prompt behind
// Habitat's block, and its history projects the Ajastin's message.
func TestScheduleRunStartsConversation(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	h.scheduledRunsOn(true)
	id := h.create(c)
	h.converse(c, id, "Tee viikkokooste", heldA)
	cur := h.current(c, id)
	workspaceChoice := piStartupChoice{Provider: "openai-codex", Model: "workspace-fixture", Thinking: "high"}
	if _, err := applyPreferences(h.root, preferencesWrite{WorkspaceModel: &workspaceModelChange{id: h.workspace, choice: &workspaceChoice}}); err != nil {
		t.Fatal(err)
	}
	const model = "openai-codex/schedule-fixture"
	code, out := h.agentSchedule(c, "POST", "", cur, scheduleBodyJSON("Viikkokooste", map[string]any{"notify": "attention", "model": model}))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	schID := out["schedule"].(map[string]any)["id"].(string)
	reply, status, problem := c.runNow(schID, "person")
	if status != 0 {
		t.Fatalf("run now: %d %s", status, problem)
	}
	run := reply["run"].(map[string]any)
	agentID, _ := run["agent_id"].(string)
	if run["state"] != "running" || run["model"] != model || !strings.HasPrefix(agentID, "pi:") {
		t.Fatalf("run %v", run)
	}
	var prompt string
	h.eventually("prompt reached Pi", func() bool {
		for _, p := range h.prompts() {
			if strings.Contains(p, "<scheduled-run ") {
				prompt = p
				return true
			}
		}
		return false
	})
	block, rest, ok := scheduleblock.Parse(prompt)
	if !ok || block.ScheduleID != schID || block.N != 1 || block.Trigger != "person" || !block.Quiet || rest != "Check the README and screenshots." {
		t.Fatalf("prompt %q", prompt)
	}
	b, _ := json.Marshal(map[string]any{"role": "user", "content": []map[string]string{{"type": "text", "text": prompt}}})
	fact, ok := receivedScheduledRun(b)
	if !ok || fact.ScheduleID != schID || fact.Name != "Viikkokooste" || fact.Previous != nil {
		t.Fatalf("fact %+v", fact)
	}
	b, _ = json.Marshal(fact)
	validateAgainstSchema(t, "history.schema.json", "scheduledRun", b)
	b, _ = json.Marshal(reply)
	validateAgainstSchema(t, "agent-schedule.schema.json", "", b)
	b, _ = json.Marshal(out)
	validateAgainstSchema(t, "agent-schedule.schema.json", "", b)
	// The run's conversation finds its schedule with --current.
	h.eventually("run conversation live", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		s := c.sessions[strings.TrimPrefix(agentID, "pi:")]
		return s != nil && s.rpc != nil && s.rpc.processGeneration != "" && s.state != "starting"
	})
	c.mu.Lock()
	choice := c.sessions[strings.TrimPrefix(agentID, "pi:")].startupChoice
	c.mu.Unlock()
	if choice == nil || choice.Provider+"/"+choice.Model != model {
		t.Fatalf("Pi started with %+v, want %s", choice, model)
	}
	if code, out := h.agentSchedule(c, "PATCH", "/"+schID, "", `{"model":""}`); code != 200 || out["schedule"].(map[string]any)["model"] != nil {
		t.Fatalf("reset model: %d %v", code, out)
	}
	r := httptest.NewRequest("GET", "http://unix"+AgentScheduleRunsPath+"?"+h.current(c, strings.TrimPrefix(agentID, "pi:")), nil)
	w := httptest.NewRecorder()
	c.agentScheduleRuns(w, r)
	var runs map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &runs)
	if w.Code != 200 || runs["schedule_id"] != schID || len(runs["runs"].([]any)) != 1 {
		t.Fatalf("runs --current: %d %s", w.Code, w.Body.String())
	}
	if historical := runs["runs"].([]any)[0].(map[string]any)["model"]; historical != model {
		t.Fatalf("reset rewrote historical model to %v", historical)
	}
	// Printed envelopes are tool output, never evidence of a change.
	result, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"result": out}})
	tool, _ := json.Marshal(map[string]any{"role": "toolResult", "toolName": "bash", "content": string(result)})
	if e := nativeBlocks(nativeEntry{ID: "tool1", Type: "message", Message: tool}); e.ScheduleChange != nil {
		t.Fatal("printed output projected as a schedule change")
	}
	b, _ = json.Marshal(runs)
	validateAgainstSchema(t, "agent-schedule.schema.json", "", b)
}

// An unpinned schedule reads the workspace's preference at launch, not when
// the schedule was created and not from the originating conversation.
func TestScheduleInheritsWorkspaceModelAtLaunch(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	h.scheduledRunsOn(true)
	origin := h.create(c)
	h.converse(c, origin, "Check the workspace", heldA)
	code, out := h.agentSchedule(c, "POST", "", h.current(c, origin), scheduleBodyJSON("Check", nil))
	if code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	id := out["schedule"].(map[string]any)["id"].(string)
	choice := piStartupChoice{Provider: "openai-codex", Model: "workspace-fixture", Thinking: "high"}
	if _, err := applyPreferences(h.root, preferencesWrite{WorkspaceModel: &workspaceModelChange{id: h.workspace, choice: &choice}}); err != nil {
		t.Fatal(err)
	}
	reply, status, problem := c.runNow(id, "person")
	if status != 0 {
		t.Fatalf("run: %d %s", status, problem)
	}
	run := reply["run"].(map[string]any)
	if run["model"] != "openai-codex/workspace-fixture" {
		t.Fatalf("run did not record its selected model: %v", run)
	}
	agentID, _ := run["agent_id"].(string)
	c.mu.Lock()
	launched := c.sessions[strings.TrimPrefix(agentID, "pi:")]
	c.mu.Unlock()
	choice.Source = "workspace"
	if launched == nil || launched.launchChoice == nil || *launched.launchChoice != choice {
		t.Fatalf("run did not launch with workspace model and thinking: %v", run)
	}
}

// A run starts only once its reservation is saved; a run still being
// started is not taken for an abandoned one by a list read meanwhile; and
// with the switch off the in-process timer keeps looking, so runs resume
// when it comes back on.
func TestScheduleReservationsAndTheSwitch(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	h.scheduledRunsOn(true)
	id := h.create(c)
	h.converse(c, id, "Joka päivä", heldA)
	hel := mustLoc(t, "Europe/Helsinki")
	var clockMu sync.Mutex
	now := time.Date(2026, 11, 20, 12, 0, 0, 0, hel)
	c.wakeClock = func() time.Time { clockMu.Lock(); defer clockMu.Unlock(); return now }
	setNow := func(t time.Time) { clockMu.Lock(); now = t; clockMu.Unlock() }
	release := make(chan struct{})
	entered := make(chan struct{}, 1)
	var starts int
	c.scheduleStart = func(schedule, scheduleRun) (string, string) {
		starts++
		entered <- struct{}{}
		<-release
		return "pi:00000000-0000-4000-8000-000000000009", ""
	}
	c.runOutcomeOf = func(string) (string, string, string) { return "running", "", "" }
	if code, out := h.agentSchedule(c, "POST", "", h.current(c, id), scheduleBodyJSON("Varmuuskopiot", map[string]any{"every": "daily", "on": nil, "time": "03:00"})); code != 200 {
		t.Fatalf("create: %d %v", code, out)
	}
	// The state directory cannot be written: nothing is reserved, nothing
	// starts.
	state := filepath.Join(h.root, ".local/state/open-habitat")
	if err := os.Chmod(state, 0500); err != nil {
		t.Fatal(err)
	}
	setNow(time.Date(2026, 11, 21, 3, 10, 0, 0, hel))
	if n := c.processDueSchedules(context.Background()); n != 0 || starts != 0 {
		t.Fatalf("started without a reservation: %d %d", n, starts)
	}
	_ = os.Chmod(state, 0700)
	// The run is reserved and its start takes long; a list read three
	// minutes later leaves it alone.
	done := make(chan int)
	go func() { done <- c.processDueSchedules(context.Background()) }()
	<-entered
	setNow(time.Date(2026, 11, 21, 3, 14, 0, 0, hel))
	if _, status, _ := c.listSchedules("", 10); status != 0 {
		t.Fatal("list")
	}
	if r := h.storedSchedules()[0].Runs; r[len(r)-1].State != "running" {
		t.Fatalf("in-flight run settled: %+v", r[len(r)-1])
	}
	close(release)
	if n := <-done; n != 1 {
		t.Fatalf("fired %d", n)
	}
	if r := h.storedSchedules()[0].Runs; r[len(r)-1].AgentID == "" || r[len(r)-1].State != "running" {
		t.Fatalf("start not recorded: %+v", r[len(r)-1])
	}
	// Off: no run is due, but the daemon keeps looking each minute.
	h.scheduledRunsOn(false)
	if next, timer := c.nextWakes(); next.IsZero() || !timer.IsZero() {
		t.Fatalf("switch off: next %v, user timer %v", next, timer)
	}
}

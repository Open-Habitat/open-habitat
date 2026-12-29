//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestScheduleContinuationOptInAndWaitingStop(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	s := continuedFixtureSchedule(t, h, "11111111-1111-4111-8111-111111111111", time.Now().Add(time.Hour))
	choose := func(on bool) {
		t.Helper()
		if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"schedule-continuation": on}}); err != nil {
			t.Fatal(err)
		}
	}
	write := func(mode string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(http.MethodPost, "http://unix/api/v1/schedules/"+s.ID,
			strings.NewReader(`{"action":"set_conversation_mode","conversation_mode":`+mode+`}`))
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set(scheduleContinuationHeader, "1")
		w := httptest.NewRecorder()
		c.SchedulesHandler().ServeHTTP(w, r)
		return w
	}
	if w := write(`"continue"`); w.Code != 409 || !strings.Contains(w.Body.String(), "experiment_off") {
		t.Fatalf("continued without opt-in: %d %s", w.Code, w.Body)
	}
	read := func() schedulesFile {
		t.Helper()
		v, err := readSchedules(h.root)
		if err != nil || len(v.Schedules) != 1 {
			t.Fatalf("synthetic schedule: %+v (%v)", v, err)
		}
		return v
	}
	if v := read(); v.SchemaVersion != 1 || v.Schedules[0].ConversationMode != "" {
		t.Fatalf("refusal changed the legacy store: %+v", v)
	}
	choose(true)
	if c.continuationSelector()(read().Schedules[0]) {
		t.Fatal("turning on the experiment changed the default for an ordinary schedule")
	}
	if w := write(`null`); w.Code != 400 {
		t.Fatalf("null is not a conversation mode: %d %s", w.Code, w.Body)
	}
	if w := write(`"continue"`); w.Code != 200 {
		t.Fatalf("opt-in choice was refused: %d %s", w.Code, w.Body)
	}
	if v := read(); v.SchemaVersion != 2 || v.Schedules[0].ConversationMode != "continue" {
		t.Fatalf("opt-in must upgrade the schedule store before a dispatch: %+v", v)
	}
	now := c.wakeNow()
	var pending scheduleRun
	selector := c.continuationSelector()
	if err := changeSchedules(h.root, func(v *schedulesFile) (bool, error) {
		s = v.Schedules[0]
		pending = scheduleRun{N: 2, State: "running", Trigger: "person", DueAt: stamp(now), StartedAt: stamp(now)}
		if err := reserveContinuation(s, &pending, selector); err != nil {
			return false, err
		}
		v.Schedules[0].RunCount = 2
		v.Schedules[0].Runs = append(v.Schedules[0].Runs, pending)
		return true, nil
	}); err != nil {
		t.Fatal(err)
	}
	if view := runView(pending); view["state"] != "waiting" || view["start_entry_key"] != nil {
		t.Fatalf("an unstarted run was projected as native: %+v", view)
	}
	choose(false)
	if !c.startContinuedRun(t.Context(), s, pending) {
		t.Fatal("turned-off reservation was not settled")
	}
	v := read()
	if stored := v.Schedules[0]; stored.ConversationMode != "continue" || stored.Runs[1].State != "skipped" || stored.Runs[1].Reason != "continuation_paused" || stored.Runs[1].Admission != nil {
		t.Fatalf("turning off continuation discarded the choice or launched the waiting run: %+v", stored)
	}
	w := httptest.NewRecorder()
	r := httptest.NewRequest(http.MethodGet, "http://unix/api/v1/schedules", nil)
	c.SchedulesHandler().ServeHTTP(w, r)
	var legacy map[string]any
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &legacy) != nil || strings.Contains(w.Body.String(), "continuation") || strings.Contains(w.Body.String(), "start_entry_key") {
		t.Fatalf("legacy reader got continuation facts: %d %s", w.Code, w.Body)
	}
}

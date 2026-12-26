//go:build linux

package daemon

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestScheduleKeepsOwnThinkingLevel(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	ctx := context.Background()
	model, thinking := "openai-codex/example", "high"
	reply, status, code := c.createSchedule(ctx, agentConversationQuery{workspace: h.workspace}, scheduleInput{Name: new("Taso"), Prompt: new("Check the output"), Every: new("daily"), Time: new("06:00"), Zone: new("UTC"), Model: &model, Thinking: &thinking})
	if status != 0 {
		t.Fatalf("create: %d %s", status, code)
	}
	id := reply["schedule"].(map[string]any)["id"].(string)
	run := func() *piStartupChoice {
		t.Helper()
		out, status, problem := c.runNow(id, "person")
		if status != 0 {
			t.Fatalf("run now: %d %s %v", status, problem, out)
		}
		run := out["run"].(map[string]any)
		agentID, _ := run["agent_id"].(string)
		c.mu.Lock()
		launched := c.sessions[strings.TrimPrefix(agentID, "pi:")].startupChoice
		c.mu.Unlock()
		if launched != nil {
			copy := *launched
			return &copy
		}
		return nil
	}
	// Change the model's default level; the schedule's own level stays.
	settings := filepath.Join(h.root, ".pi", "agent")
	if err := os.MkdirAll(settings, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(settings, "settings.json"), []byte(`{"defaultProvider":"openai-codex","defaultModel":"example","defaultThinkingLevel":"low","modelThinkingLevels":{"openai-codex/example":"low"}}`), 0600); err != nil {
		t.Fatal(err)
	}
	if choice := run(); choice == nil || choice.Model != "example" || choice.Thinking != "high" || choice.Provider != "openai-codex" {
		t.Fatalf("schedule did not keep its own level: %+v", choice)
	}
	handler := c.SchedulesHandler()
	get := func(header string) string {
		t.Helper()
		req := httptest.NewRequest(http.MethodGet, "http://unix"+SchedulesPath, nil)
		if header != "" {
			req.Header.Set(scheduleThinkingHeader, header)
		}
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != 200 {
			t.Fatalf("schedules get: %d %s", w.Code, w.Body)
		}
		return w.Body.String()
	}
	if legacy := get(""); strings.Contains(legacy, `"thinking"`) {
		t.Fatalf("legacy client got thinking field: %s", legacy)
	}
	if body := get("1"); !strings.Contains(body, `"thinking":"high"`) {
		t.Fatalf("opted-in client lacks thinking: %s", body)
	}
	// The person's browser changes the schedule's level with the opt-in header.
	req := httptest.NewRequest(http.MethodPost, "http://unix"+SchedulesPath+"/"+id, strings.NewReader(`{"action":"set_model","model":"openai-codex/example","thinking":"low"}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set(scheduleThinkingHeader, "1")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"thinking":"low"`) {
		t.Fatalf("set schedule thinking: %d %s", w.Code, w.Body)
	}
	stored, err := readSchedules(h.root)
	if err != nil || len(stored.Schedules) != 1 || stored.Schedules[0].Thinking != "low" {
		t.Fatalf("stored schedule thinking: %+v %v", stored.Schedules, err)
	}
	// A missing thinking sidecar (older stored file) reads as no own level.
	if err := os.Remove(filepath.Join(h.root, ".local", "state", "open-habitat", scheduleThinkingFileName)); err != nil {
		t.Fatal(err)
	}
	stored, err = readSchedules(h.root)
	if err != nil || stored.Schedules[0].Thinking != "" || stored.Schedules[0].FallbackThinking != "" {
		t.Fatalf("missing sidecar read: %+v %v", stored.Schedules, err)
	}
}

//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestScheduleAcknowledgmentTargetsOneFailedRun(t *testing.T) {
	const id = "sch_0123456789abcdef"
	const at = "2026-12-14T06:00:00Z"
	const next = "2026-12-15T06:00:00Z"
	original := schedule{
		ID: id, Name: "Stock check", WorkspaceID: "ws_example123", Prompt: "Check the stock.",
		State: "paused_after_failures", PausedBy: "failures", PausedAt: at,
		Every: "daily", Time: "06:00", Zone: "UTC", Notify: "attention", New: true,
		CreatedBy: scheduleChange{At: at, What: "created"}, RunCount: 2,
		Runs: []scheduleRun{
			{N: 1, State: "done", DueAt: at},
			{N: 2, State: "failed", DueAt: at, EndedAt: at, Reason: "turn_error", Evidence: &scheduleFailureFact{
				Cause: "provider_usage_limit", Model: "openai-codex/example", ResetsAt: next,
			}},
		},
	}
	home, other := t.TempDir(), t.TempDir()
	for _, dir := range []string{home, other} {
		if err := saveSchedules(dir, schedulesFile{Schedules: []schedule{original}}); err != nil {
			t.Fatal(err)
		}
	}
	serve := func(home, method, path, body string, optIn, owner bool) *httptest.ResponseRecorder {
		c := &ConversationController{home: home, trusted: func(*http.Request) bool { return owner }}
		r := httptest.NewRequest(method, "http://unix"+SchedulesPath+path, strings.NewReader(body))
		if optIn {
			r.Header.Set(scheduleAttentionHeader, "1")
		}
		if method == http.MethodPost {
			r.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		c.SchedulesHandler().ServeHTTP(w, r)
		return w
	}
	post := func(body string) *httptest.ResponseRecorder {
		return serve(home, http.MethodPost, "/"+id, body, false, true)
	}
	read := func(dir string, optIn bool) string {
		t.Helper()
		w := serve(dir, http.MethodGet, "", "", optIn, true)
		if w.Code != 200 {
			t.Fatalf("list: %d %s", w.Code, w.Body)
		}
		return w.Body.String()
	}
	attention := func(dir string) int {
		t.Helper()
		var reply struct {
			Schedules []struct {
				Attention *scheduleRun `json:"attention_run"`
			}
		}
		if err := json.Unmarshal([]byte(read(dir, true)), &reply); err != nil || len(reply.Schedules) != 1 {
			t.Fatalf("attention response: %+v %v", reply, err)
		}
		if r := reply.Schedules[0].Attention; r != nil {
			return r.N
		}
		return 0
	}
	assert := func(w *httptest.ResponseRecorder, status int) {
		t.Helper()
		if w.Code != status {
			t.Fatalf("expected %d, got %d: %s", status, w.Code, w.Body)
		}
	}
	legacy := read(home, false)
	if strings.Contains(legacy, "attention_run") || strings.Contains(legacy, "failure_evidence") {
		t.Fatalf("legacy client got unknown fields: %s", legacy)
	}
	assert(post(`{"action":"seen"}`), 200)
	if n := attention(home); n != 2 {
		t.Fatalf("opening dismissed failure: %d", n)
	}
	assert(serve(home, http.MethodPost, "/"+id, `{"action":"acknowledge_run","run":2}`, false, false), 403)
	for _, body := range []string{`{"action":"acknowledge_run"}`, `{"action":"acknowledge_run","run":null}`,
		`{"action":"acknowledge_run","run":0}`, `{"action":"acknowledge_run","run":9007199254740992}`,
		`{"action":"seen","run":2}`, `{"action":"acknowledge_run","run":2,"model":""}`} {
		assert(post(body), 400)
	}
	assert(post(`{"action":"acknowledge_run","run":1}`), 404)
	assert(post(`{"action":"acknowledge_run","run":99}`), 404)

	// The scheduler completes a newer failure while two old tabs submit
	// the acknowledgment. Either lock order must leave run 3 unread.
	newer := scheduleRun{N: 3, State: "failed", DueAt: next, EndedAt: next, Reason: "workspace_missing"}
	var wg sync.WaitGroup
	for range 2 {
		wg.Go(func() {
			if w := post(`{"action":"acknowledge_run","run":2}`); w.Code != 200 {
				t.Errorf("acknowledge: %d %s", w.Code, w.Body)
			}
		})
	}
	if err := changeSchedules(home, func(v *schedulesFile) (bool, error) {
		v.Schedules[0].Runs = append(v.Schedules[0].Runs, newer)
		v.Schedules[0].RunCount++
		return true, nil
	}); err != nil {
		t.Fatal(err)
	}
	wg.Wait()
	if n := attention(home); n != 3 {
		t.Fatalf("stale acknowledgment hid newer failure: %d", n)
	}
	assert(post(`{"action":"acknowledge_run","run":3}`), 200)
	assert(post(`{"action":"acknowledge_run","run":3}`), 200)
	if n := attention(home); n != 0 {
		t.Fatalf("failure still draws attention on readback: %d", n)
	}
	if n := attention(other); n != 2 {
		t.Fatalf("independent account was changed: %d", n)
	}
	stored, err := readSchedules(home)
	if err != nil || len(stored.Schedules) != 1 {
		t.Fatalf("readback: %+v %v", stored, err)
	}
	original.New, original.RunCount = false, 3
	original.Runs = append(original.Runs, newer)
	original.Runs[1].Acknowledged, original.Runs[2].Acknowledged = true, true
	if actual := stored.Schedules[0]; !reflect.DeepEqual(actual, original) {
		t.Fatalf("acknowledgment changed more than the run flags: %+v", actual)
	}
}

func TestScheduledRunFailureEvidenceFromNativeTerminalReply(t *testing.T) {
	const runDate = "2026-12-14T06:01:00Z"
	const reset = "2026-12-15T07:00:00Z"
	at := parseStamp(runDate)
	quota := fmt.Sprintf(`429 {"error":{"type":"usage_limit_reached","resets_at":%d,"detail":"synthetic-private-payload"}}`, parseStamp(reset).Unix())
	native := func(id, parent, role, stop, text string) string {
		b, _ := json.Marshal(map[string]any{
			"type": "message", "id": id, "parentId": parent, "timestamp": runDate,
			"message": map[string]any{"role": role, "stopReason": stop, "provider": "openai-codex", "model": "actual-model",
				"errorMessage": text, "content": []map[string]string{{"type": "text", "text": quota}}},
		})
		return string(b)
	}
	user := native("aabbcc00", "", "user", "", quota)
	limit := native("aabbcc01", "aabbcc00", "assistant", "error", quota)
	for _, tc := range []struct {
		name, lines, want, resetsAt string
	}{
		{"structured limit", user + "\n" + limit, "provider_usage_limit", reset},
		{"rounded retry is not a reset", user + "\n" + native("aabbcc02", "aabbcc00", "assistant", "error", "You have hit your ChatGPT usage limit. Try again in ~45 min."), "provider_usage_limit", ""},
		{"throttle", user + "\n" + native("aabbcc02", "aabbcc00", "assistant", "error", "429 Too Many Requests"), "provider_rate_limit", ""},
		{"access denied", user + "\n" + native("aabbcc02", "aabbcc00", "assistant", "error", "401 Unauthorized"), "provider_access_denied", ""},
		{"token expired", user + "\n" + native("aabbcc02", "aabbcc00", "assistant", "error", "Your authentication token has expired."), "provider_access_denied", ""},
		{"user and assistant text not evidence", user + "\n" + native("aabbcc02", "aabbcc00", "assistant", "error", "529 overloaded"), "", ""},
		{"later turn is not the run", user + "\n" + limit + "\n" + native("aabbcc02", "aabbcc01", "user", "", "") + "\n" + native("aabbcc03", "aabbcc02", "assistant", "error", quota), "", ""},
		{"inactive branch not evidence", user + "\n" + limit + "\n" + native("aabbcc02", "aabbcc00", "assistant", "stop", ""), "", ""},
		{"unproven continuation", user + "\n" + limit + "\n" + native("aabbcc02", "aabbcc01", "assistant", "error", quota), "", ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			scan := scanBranchStream(strings.NewReader(tc.lines), true)
			if f := scan.runFailure; tc.want != "" {
				if f == nil || f.Cause != tc.want || f.Model != "openai-codex/actual-model" || f.ResetsAt != tc.resetsAt || scan.runFailureAt != at.UnixMilli() {
					t.Fatalf("run evidence: %+v, failure at %d", f, scan.runFailureAt)
				}
				b, _ := json.Marshal(f)
				if strings.Contains(string(b), "synthetic-private-payload") {
					t.Fatal("raw error exposed")
				}
			} else if f != nil {
				t.Fatalf("unwarranted evidence: %+v", f)
			}
		})
	}
	if f := scheduleFailureFromProvider("openai-codex", "actual-model", quota, at.Add(48*time.Hour)); f == nil || f.ResetsAt != "" {
		t.Fatalf("accepted reset before the failure: %+v", f)
	}
	const bridge = "Claude quota exceeded — rate limit (seven_day)"
	for _, tc := range []struct{ text, wantReset string }{
		{bridge + " — resets 2026-12-15T07:00:00.000Z: synthetic-private-payload", reset},
		{bridge + " — resets 9:00:00 AM: synthetic-private-payload", ""},
		{bridge + ": error with unrelated text: resets " + reset, ""},
	} {
		f := scheduleFailureFromProvider("claude-bridge", "actual-model", tc.text, at)
		if f == nil || f.Cause != "provider_usage_limit" || f.Window != "seven_day" || f.ResetsAt != tc.wantReset {
			t.Errorf("unexpected bridge evidence: %+v", f)
		}
	}
}

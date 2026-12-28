//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func wireAdditionsRequest(r *http.Request) *http.Request {
	r.Header.Set(wireAdditionsHeader, "1")
	return r
}

func TestProjectLegacyWireStripsPostReleaseAdditions(t *testing.T) {
	raw := `{
		"schema_version":1,
		"entries":[
			{"entry_key":"q","kind":"unknown","entry_type":"question_moved","question_moved":{"to":"11111111-1111-4111-8111-111111111111"}},
			{"entry_key":"m","kind":"unknown","runs_moved":{"to":"pi:11111111-1111-4111-8111-111111111111","runs":[{"run_id":"01m53wnktnxb4w2xgdd79a66de"}]}},
			{"entry_key":"r","kind":"assistant","ai_rule":{"reason":"provider"}},
			{"entry_key":"rest","kind":"unknown","restart":{"wakes_itself":true,"runs":[{"run_id":"01m53wnktnxb4w2xgdd79a66de","title":"x","state":"handed_over"}],"processes":[],"still_running":[]}},
			{"entry_key":"p","kind":"unknown","blocks":[{"type":"process_event","process_event":{"kind":"success","spinoff":[{"run_id":"01m53wnktnxb4w2xgdd79a66de","title":"x","status":"handed-over","landed":false,"commit":null,"state":"handed_over","preserved":false,"predecessor_run_id":"01m53wnktnxb4w2xgdd79a66df","successor_run_id":"01m53wnktnxb4w2xgdd79a66dg","landed_method":"git-verified"}]}}]}
		]
	}`
	raw = raw[:len(raw)-1] + `,"runs":[{"run_id":"01m53wnktnxb4w2xgdd79a66de","title":"x","state":"handed_over","status":"handed-over","source_branch":"main","worktree":"","preserved":false,"branch":"","summary":"x","created_at":"2026-01-01T00:00:00Z","open_ask":{"ask_id":7,"question":"q","default":"keep","expires_at":"2026-12-28T12:00:00Z"}}]}`
	projected := projectLegacyWire([]byte(raw))
	for _, gone := range []string{"question_moved", "runs_moved", "ai_rule", "wakes_itself", "predecessor_run_id", "successor_run_id", "landed_method", "handed_over", "handed-over", "open_ask"} {
		if strings.Contains(string(projected), `"`+gone+`"`) || strings.Contains(string(projected), gone) {
			t.Fatalf("legacy wire kept %q: %s", gone, projected)
		}
	}
	var value struct {
		Entries []map[string]any `json:"entries"`
		Runs    []map[string]any `json:"runs"`
	}
	if err := json.Unmarshal(projected, &value); err != nil {
		t.Fatal(err)
	}
	if _, ok := value.Entries[0]["entry_type"]; ok {
		t.Fatalf("legacy wire kept question_moved entry_type: %v", value.Entries[0])
	}
	rest := value.Entries[3]["restart"].(map[string]any)
	if rest["runs"].([]any)[0].(map[string]any)["state"] != "awaiting" {
		t.Fatalf("restart run state: %v", rest)
	}
	spinoff := value.Entries[4]["blocks"].([]any)[0].(map[string]any)["process_event"].(map[string]any)["spinoff"].([]any)[0].(map[string]any)
	if spinoff["status"] != "done" || spinoff["state"] != "waiting_parent" {
		t.Fatalf("process spinoff mapping: %v", spinoff)
	}
	if _, ok := value.Runs[0]["status"]; ok || value.Runs[0]["state"] != "waiting_parent" {
		t.Fatalf("spinoff row mapping: %v", value.Runs[0])
	}
	projected = projectLegacyWire([]byte(`{"schedule":{"id":"x","fallback_model":"a/b","fallback_thinking":"high","thinking":"low"},"runs":[{"fallback_model":"a/b","fallback_reason":"model_unavailable"}]}`))
	if strings.Contains(string(projected), "fallback_") || strings.Contains(string(projected), `"thinking"`) {
		t.Fatalf("schedule legacy wire: %s", projected)
	}
}

func TestHistoryJSONHidesNewFieldsWithoutHeader(t *testing.T) {
	body := map[string]any{"entries": []any{map[string]any{"entry_key": "r", "ai_rule": map[string]any{"reason": "provider"}}}}
	for _, tc := range []struct {
		name   string
		header string
		want   bool
	}{
		{"legacy", "", false},
		{"opted in", wireAdditionsHeader, true},
	} {
		req := httptest.NewRequest("GET", "http://unix/history", nil)
		if tc.header != "" {
			req.Header.Set(tc.header, "1")
		}
		w := httptest.NewRecorder()
		historyJSONFor(w, req, body)
		got := strings.Contains(w.Body.String(), `"ai_rule"`)
		if got != tc.want {
			t.Fatalf("%s: ai_rule=%v body=%s", tc.name, got, w.Body.String())
		}
	}
}

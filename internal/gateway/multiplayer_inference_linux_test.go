//go:build linux

package gateway

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestMultiplayerInferenceUsesOnlyHolderCredential(t *testing.T) {
	const key = "synthetic-site-key"
	calls := 0
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if r.URL.Path != "/v1/responses" || r.Header.Get("Authorization") != "Bearer "+key || r.Header.Get("OpenAI-Project") != "" {
			t.Error("upstream got the wrong route, credential or project")
		}
		var body struct {
			Model  string `json:"model"`
			Store  bool   `json:"store"`
			Stream bool   `json:"stream"`
		}
		if json.NewDecoder(r.Body).Decode(&body) != nil || body.Model != "gpt-example" || body.Store || !body.Stream {
			t.Error("upstream did not get the checked model and stream policy")
		}
		w.Header().Set("Content-Type", "text/event-stream")
		_, _ = w.Write([]byte("data: synthetic\n\n"))
	}))
	defer upstream.Close()
	policy := MultiplayerInference{APIKey: key, Models: []string{"gpt-example"}, DefaultModel: "gpt-example"}
	for _, tc := range []struct {
		name, method, path, body string
		allow, configured        bool
		status, calls            int
	}{
		{"no key", "POST", "/v1/responses", `{"model":"gpt-example"}`, true, false, 503, 0},
		{"not admitted", "POST", "/v1/responses", `{"model":"gpt-example"}`, false, true, 404, 0},
		{"another model", "POST", "/v1/responses", `{"model":"gpt-other"}`, true, true, 400, 0},
		{"other endpoint", "GET", "/v1/models", ``, true, true, 404, 0},
		{"policy contains no key", "GET", "/models", ``, true, true, 200, 0},
		{"holder replaces caller auth", "POST", "/v1/responses", `{"model":"gpt-other","model":"gpt-example","store":true}`, true, true, 200, 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			p := policy
			if !tc.configured {
				p.APIKey = ""
			}
			before := calls
			request := httptest.NewRequest(tc.method, tc.path, strings.NewReader(tc.body))
			request.Header.Set("Authorization", "Bearer synthetic-personal-credential")
			request.Header.Set("OpenAI-Project", "another-project")
			response := httptest.NewRecorder()
			p.inferenceHandler(func(*http.Request) bool { return tc.allow }, upstream.Client(), upstream.URL+"/v1/responses").ServeHTTP(response, request)
			if response.Code != tc.status || calls-before != tc.calls || strings.Contains(response.Body.String(), key) {
				t.Errorf("unexpected status or upstream call count: %d, %d", response.Code, calls-before)
			}
		})
	}
}

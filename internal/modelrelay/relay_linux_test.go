//go:build linux

package modelrelay

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func noLimit(next http.Handler) http.Handler { return next }

func TestHandlerAppliesBudgetOnlyToInference(t *testing.T) {
	p := Policy{Provider: "anthropic", APIKey: "synthetic-site-key", Models: []string{"claude-example"}, DefaultModel: "claude-example"}
	h := p.Handler(func(http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusTooManyRequests)
		})
	}, nil)
	for _, tc := range []struct {
		method, path string
		status       int
	}{
		{"GET", "/models", http.StatusOK},
		{"POST", "/v1/messages", http.StatusTooManyRequests},
		{"POST", "/v1/messages?param=value", http.StatusNotFound},
		{"GET", "/v1/messages", http.StatusNotFound},
		{"POST", "/v1/responses", http.StatusNotFound},
	} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest(tc.method, tc.path, nil))
		if w.Code != tc.status {
			t.Errorf("%s %s: got %d, want %d", tc.method, tc.path, w.Code, tc.status)
		}
	}
}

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
	policy := Policy{Provider: "openai", APIKey: key, Models: []string{"gpt-example"}, DefaultModel: "gpt-example"}
	for _, tc := range []struct {
		name, method, path, body string
		configured               bool
		status, calls            int
	}{
		{"no key", "POST", "/v1/responses", `{"model":"gpt-example"}`, false, 503, 0},
		{"another model", "POST", "/v1/responses", `{"model":"gpt-other"}`, true, 400, 0},
		{"other endpoint", "GET", "/v1/models", ``, true, 404, 0},
		{"previous response", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","previous_response_id":"resp_example"}`, true, 400, 0},
		{"conversation", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","conversation":"conv_example"}`, true, 400, 0},
		{"stored prompt", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","prompt":{"id":"pmpt_example"}}`, true, 400, 0},
		{"background", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","background":true}`, true, 400, 0},
		{"unknown field", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","unknown":true}`, true, 400, 0},
		{"stored item", "POST", "/v1/responses", `{"model":"gpt-example","input":[{"type":"item_reference","id":"msg_example"}]}`, true, 400, 0},
		{"stored file", "POST", "/v1/responses", `{"model":"gpt-example","input":[{"role":"user","content":[{"type":"input_image","detail":"auto","file_id":"file_example"}]}]}`, true, 400, 0},
		{"nested vector stores", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","tools":[{"type":"function","name":"read","parameters":{},"vector_store_ids":["vs_example"]}]}`, true, 400, 0},
		{"hosted tool selector", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","tool_choice":{"type":"web_search"}}`, true, 400, 0},
		{"hosted tool item", "POST", "/v1/responses", `{"model":"gpt-example","input":[{"type":"mcp_approval_response","approval_request_id":"mcpr_example","approve":true}]}`, true, 400, 0},
		{"policy contains no key", "GET", "/models", ``, true, 200, 0},
		{"holder replaces caller auth", "POST", "/v1/responses", `{"model":"gpt-other","model":"gpt-example","store":true,"stream":false,"instructions":"Use the local tool","input":[{"role":"user","content":[{"type":"input_text","text":"Hello"}]},{"type":"function_call","call_id":"call_a","name":"read","arguments":"{}"},{"type":"function_call_output","call_id":"call_a","output":"local result"}],"tools":[{"type":"function","name":"read","description":"Read locally","parameters":{"type":"object"},"strict":false}],"reasoning":{"effort":"low","summary":"auto"},"include":["reasoning.encrypted_content"],"max_output_tokens":100}`, true, 200, 1},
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
			p.handler(noLimit, upstream.Client(), upstream.URL+"/v1/responses", nil).ServeHTTP(response, request)
			if response.Code != tc.status || calls-before != tc.calls || strings.Contains(response.Body.String(), key) {
				t.Errorf("unexpected status or upstream call count: %d, %d", response.Code, calls-before)
			}
		})
	}
	for _, tool := range []string{"web_search", "web_search_preview"} {
		t.Run(tool, func(t *testing.T) {
			r := httptest.NewRequest("POST", "/v1/responses", strings.NewReader(`{"model":"gpt-example","input":"hello","tools":[{"type":"`+tool+`"}]}`))
			w := httptest.NewRecorder()
			policy.handler(noLimit, upstream.Client(), upstream.URL+"/v1/responses", nil).ServeHTTP(w, r)
			if w.Code != http.StatusOK || w.Body.String() != "data: synthetic\n\n" {
				t.Fatalf("search stream: %d %q", w.Code, w.Body.String())
			}
		})
	}
	for _, tool := range []string{"file_search", "code_interpreter", "computer_use", "mcp", "image_generation"} {
		t.Run(tool, func(t *testing.T) {
			before := calls
			r := httptest.NewRequest("POST", "/v1/responses", strings.NewReader(`{"model":"gpt-example","input":"hello","tools":[{"type":"`+tool+`"}]}`))
			w := httptest.NewRecorder()
			policy.handler(noLimit, upstream.Client(), upstream.URL+"/v1/responses", nil).ServeHTTP(w, r)
			if w.Code != http.StatusBadRequest || calls != before {
				t.Errorf("hosted tool %s reached upstream or returned %d", tool, w.Code)
			}
		})
	}
}

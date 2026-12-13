//go:build linux

package gateway

import (
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func TestMultiplayerListenerReleasesConnectionSlotOnce(t *testing.T) {
	addr := &net.UnixAddr{Name: filepath.Join(t.TempDir(), "inference.sock"), Net: "unix"}
	ln, err := net.ListenUnix("unix", addr)
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	listener := &multiplayerListener{UnixListener: ln, slots: make(chan struct{}, 1)}
	for range 2 {
		client, err := net.DialUnix("unix", nil, addr)
		if err != nil {
			t.Fatal(err)
		}
		server, err := listener.Accept()
		if err != nil {
			client.Close()
			t.Fatal(err)
		}
		if len(listener.slots) != 1 {
			t.Fatal("accepted connection did not take a slot")
		}
		if err := server.Close(); err != nil {
			t.Fatal(err)
		}
		_ = server.Close()
		_ = client.Close()
		if len(listener.slots) != 0 {
			t.Fatal("closing a connection did not release its slot")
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
	policy := MultiplayerInference{Provider: "openai", APIKey: key, Models: []string{"gpt-example"}, DefaultModel: "gpt-example"}
	for _, tc := range []struct {
		name, method, path, body string
		allow, configured        bool
		status, calls            int
	}{
		{"no key", "POST", "/v1/responses", `{"model":"gpt-example"}`, true, false, 503, 0},
		{"not admitted", "POST", "/v1/responses", `{"model":"gpt-example"}`, false, true, 404, 0},
		{"another model", "POST", "/v1/responses", `{"model":"gpt-other"}`, true, true, 400, 0},
		{"other endpoint", "GET", "/v1/models", ``, true, true, 404, 0},
		{"previous response", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","previous_response_id":"resp_example"}`, true, true, 400, 0},
		{"conversation", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","conversation":"conv_example"}`, true, true, 400, 0},
		{"stored prompt", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","prompt":{"id":"pmpt_example"}}`, true, true, 400, 0},
		{"background", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","background":true}`, true, true, 400, 0},
		{"unknown field", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","unknown":true}`, true, true, 400, 0},
		{"stored item", "POST", "/v1/responses", `{"model":"gpt-example","input":[{"type":"item_reference","id":"msg_example"}]}`, true, true, 400, 0},
		{"stored file", "POST", "/v1/responses", `{"model":"gpt-example","input":[{"role":"user","content":[{"type":"input_image","detail":"auto","file_id":"file_example"}]}]}`, true, true, 400, 0},
		{"nested vector stores", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","tools":[{"type":"function","name":"read","parameters":{},"vector_store_ids":["vs_example"]}]}`, true, true, 400, 0},
		{"hosted tool selector", "POST", "/v1/responses", `{"model":"gpt-example","input":"hello","tool_choice":{"type":"web_search"}}`, true, true, 400, 0},
		{"hosted tool item", "POST", "/v1/responses", `{"model":"gpt-example","input":[{"type":"mcp_approval_response","approval_request_id":"mcpr_example","approve":true}]}`, true, true, 400, 0},
		{"policy contains no key", "GET", "/models", ``, true, true, 200, 0},
		{"holder replaces caller auth", "POST", "/v1/responses", `{"model":"gpt-other","model":"gpt-example","store":true,"stream":false,"instructions":"Use the local tool","input":[{"role":"user","content":[{"type":"input_text","text":"Hello"}]},{"type":"function_call","call_id":"call_a","name":"read","arguments":"{}"},{"type":"function_call_output","call_id":"call_a","output":"local result"}],"tools":[{"type":"function","name":"read","description":"Read locally","parameters":{"type":"object"},"strict":false}],"reasoning":{"effort":"low","summary":"auto"},"include":["reasoning.encrypted_content"],"max_output_tokens":100}`, true, true, 200, 1},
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
			p.inferenceHandler(func(*http.Request) bool { return tc.allow }, upstream.Client(), upstream.URL+"/v1/responses", nil).ServeHTTP(response, request)
			if response.Code != tc.status || calls-before != tc.calls || strings.Contains(response.Body.String(), key) {
				t.Errorf("unexpected status or upstream call count: %d, %d", response.Code, calls-before)
			}
		})
	}
	for _, tool := range []string{"web_search", "web_search_preview"} {
		t.Run(tool, func(t *testing.T) {
			r := httptest.NewRequest("POST", "/v1/responses", strings.NewReader(`{"model":"gpt-example","input":"hello","tools":[{"type":"`+tool+`"}]}`))
			w := httptest.NewRecorder()
			policy.inferenceHandler(func(*http.Request) bool { return true }, upstream.Client(), upstream.URL+"/v1/responses", nil).ServeHTTP(w, r)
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
			policy.inferenceHandler(func(*http.Request) bool { return true }, upstream.Client(), upstream.URL+"/v1/responses", nil).ServeHTTP(w, r)
			if w.Code != http.StatusBadRequest || calls != before {
				t.Errorf("hosted tool %s reached upstream or returned %d", tool, w.Code)
			}
		})
	}
}

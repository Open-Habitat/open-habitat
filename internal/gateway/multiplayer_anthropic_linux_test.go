//go:build linux

package gateway

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestMultiplayerAnthropicSearchUsesOnlyHolderCredential(t *testing.T) {
	const key = "synthetic-anthropic-key"
	const model = "claude-sonnet-4-6"
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/messages" || r.URL.RawQuery != "" || r.Header.Get("x-api-key") != key || r.Header.Get("anthropic-version") != "2023-06-01" || r.Header.Get("authorization") != "" || r.Header.Get("anthropic-beta") != "" {
			t.Error("wrong upstream route, credential or version")
		}
		var body map[string]json.RawMessage
		if json.NewDecoder(r.Body).Decode(&body) != nil || string(body["model"]) != `"`+model+`"` || string(body["stream"]) != "true" || body["store"] != nil || !strings.Contains(string(body["tools"]), `"type":"web_search_20250305"`) {
			t.Errorf("unexpected upstream body: %s", body)
		}
		w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
		_, _ = w.Write([]byte("event: message_stop\ndata: {\"type\":\"message_stop\"}\n\n"))
	}))
	defer upstream.Close()
	p := MultiplayerInference{Provider: "anthropic", APIKey: key, Models: []string{model}, DefaultModel: model}
	h := p.inferenceHandler(func(*http.Request) bool { return true }, upstream.Client(), upstream.URL+"/v1/messages", nil)
	valid := `{"model":"` + model + `","max_tokens":256,"stream":false,"system":[{"type":"text","text":"synthetic"}],"messages":[{"role":"user","content":"search"}],"tools":[{"name":"read","input_schema":{"type":"object"}},{"type":"web_search_20250305","name":"web_search","max_uses":3}]}`
	for _, tc := range []struct {
		path, body string
		code       int
	}{
		{"/v1/messages", valid, 200},
		{"/v1/responses", valid, 404},
		{"/v1/messages?beta=true", valid, 404},
		{"/v1/messages", strings.Replace(valid, model, "not-allowed", 1), 400},
		{"/v1/messages", valid[:len(valid)-1] + `,"container":"container_example"}`, 400},
		{"/v1/messages", valid[:len(valid)-1] + `,"cache_control":{"type":"ephemeral"}}`, 400},
		{"/v1/messages", strings.Replace(valid, `"content":"search"`, `"content":[{"type":"image","source":{"type":"file","file_id":"file_example"}}]`, 1), 400},
		{"/v1/messages", strings.Replace(valid, `"content":"search"`, `"content":[{"type":"image","source":{"type":"url","url":"https://example.test/"}}]`, 1), 400},
		{"/v1/messages", strings.Replace(valid, "web_search_20250305", "web_search_20260209", 1), 400},
		{"/v1/messages", strings.Replace(valid, "web_search_20250305", "web_fetch_20250910", 1), 400},
		{"/v1/messages", strings.Replace(valid, `"max_uses":3`, `"max_uses":3,"container":"container_example"`, 1), 400},
	} {
		r := httptest.NewRequest("POST", tc.path, strings.NewReader(tc.body))
		r.Header.Set("x-api-key", "personal")
		r.Header.Set("authorization", "Bearer personal")
		r.Header.Set("anthropic-version", "invalid")
		r.Header.Set("anthropic-beta", "files-api-2025-04-14")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != tc.code || strings.Contains(w.Body.String(), key) || tc.code == 200 && !strings.Contains(w.Body.String(), "event: message_stop") {
			t.Errorf("%s %s: wanted %d, got %d %q", tc.path, tc.body, tc.code, w.Code, w.Body.String())
		}
	}
}

func TestMultiplayerAnthropicWorkspaceRefusalIsSafeAndActionable(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("anthropic-workspace-id") != "" {
			t.Error("forwarded a workspace header from the caller")
		}
		w.WriteHeader(400)
		_, _ = w.Write([]byte(`{"type":"error","error":{"type":"invalid_request_error","message":"Supply the anthropic-workspace-id header for synthetic-private-key"}}`))
	}))
	defer upstream.Close()
	var logs bytes.Buffer
	p := MultiplayerInference{Provider: "anthropic", APIKey: "synthetic-private-key", Models: []string{"claude-example"}, DefaultModel: "claude-example"}
	h := p.inferenceHandler(func(*http.Request) bool { return true }, upstream.Client(), upstream.URL+"/v1/messages", CallbackLogger(&logs))
	for range 2 {
		r := httptest.NewRequest("POST", "/v1/messages", strings.NewReader(`{"model":"claude-example","max_tokens":32,"messages":[{"role":"user","content":"hello"}]}`))
		r.Header.Set("anthropic-workspace-id", "synthetic-caller-workspace")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if body := w.Body.String(); w.Code != 400 || !strings.Contains(body, "server_model_key_refused: The server's model key was refused. Ask your administrator.") || strings.Contains(body, "anthropic-workspace-id") || strings.Contains(body, p.APIKey) {
			t.Fatalf("unsafe or unhelpful response: %d %s", w.Code, body)
		}
	}
	if log := logs.String(); strings.Count(log, "anthropic_workspace_key_required") != 1 || !strings.Contains(log, "organization-scoped") || !strings.Contains(log, "workspace-scoped key") || strings.Contains(log, p.APIKey) {
		t.Fatalf("unsafe, repeated or unhelpful log: %s", log)
	}
}

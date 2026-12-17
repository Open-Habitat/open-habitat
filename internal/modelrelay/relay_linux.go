//go:build linux

package modelrelay

import (
	"bytes"
	"encoding/json"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/anthropickey"
)

// Policy is the operator's multiplayer model selection and credential.
type Policy struct {
	Provider     string
	APIKey       string
	Models       []string
	DefaultModel string
}

func (p Policy) endpoint() (path, upstream string) {
	switch p.Provider {
	case "openai":
		return "/v1/responses", "https://api.openai.com/v1/responses"
	case "anthropic":
		return "/v1/messages", "https://api.anthropic.com/v1/messages"
	default:
		return "", ""
	}
}

// Handler serves the multiplayer model protocol for already-admitted requests.
// limitInference wraps only valid inference routes, not model discovery.
func (p Policy) Handler(limitInference func(http.Handler) http.Handler, log *slog.Logger) http.Handler {
	_, upstream := p.endpoint()
	return p.handler(limitInference, upstreamClient(), upstream, log)
}

func (p Policy) handler(limitInference func(http.Handler) http.Handler, client *http.Client, upstream string, log *slog.Logger) http.Handler {
	path, _ := p.endpoint()
	models := make(map[string]bool, len(p.Models))
	for _, model := range p.Models {
		models[model] = true
	}
	var scopeReported sync.Once
	inference := limitInference(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body map[string]json.RawMessage
		dec := json.NewDecoder(r.Body)
		if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || !multiplayerRequest(p.Provider, body, models) {
			http.Error(w, "Invalid multiplayer model request.", http.StatusBadRequest)
			return
		}
		// Re-encode the validated model exactly once; do not let upstream and
		// the holder make different decisions about duplicate JSON members.
		// Do not permit a caller to change the billing project via headers.
		if p.Provider == "openai" {
			body["store"] = json.RawMessage(`false`)
		}
		body["stream"] = json.RawMessage(`true`)
		wire, err := json.Marshal(body)
		if err != nil {
			http.Error(w, "Invalid multiplayer model request.", http.StatusBadRequest)
			return
		}
		req, err := http.NewRequestWithContext(r.Context(), http.MethodPost, upstream, bytes.NewReader(wire))
		if err != nil {
			http.Error(w, "The multiplayer model is unavailable.", http.StatusBadGateway)
			return
		}
		req.Header.Set("Content-Type", "application/json")
		if p.Provider == "anthropic" {
			req.Header.Set("X-API-Key", p.APIKey)
			req.Header.Set("Anthropic-Version", "2023-06-01")
		} else {
			req.Header.Set("Authorization", "Bearer "+p.APIKey)
		}
		resp, err := client.Do(req)
		if err != nil {
			http.Error(w, "The multiplayer model is unavailable.", http.StatusBadGateway)
			return
		}
		defer resp.Body.Close()
		if p.Provider == "anthropic" && anthropickey.WorkspaceRefused(resp) {
			if log != nil {
				scopeReported.Do(func() {
					log.Warn("multiplayer_inference", "outcome", "refused", "reason", "anthropic_workspace_key_required", "action", anthropickey.OperatorMessage)
				})
			}
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			_ = json.NewEncoder(w).Encode(map[string]any{"type": "error", "error": map[string]string{
				"type": "invalid_request_error", "message": anthropickey.TurnFailure + ": " + anthropickey.PersonMessage,
			}})
			return
		}
		if resp.StatusCode != 200 || resp.Header.Get("Content-Type") != "text/event-stream; charset=utf-8" && resp.Header.Get("Content-Type") != "text/event-stream" {
			// Upstream errors can echo supplied data. Never relay or log them.
			http.Error(w, "The multiplayer model is unavailable.", http.StatusBadGateway)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		w.WriteHeader(http.StatusOK)
		controller := http.NewResponseController(w)
		_ = controller.Flush()
		buf := make([]byte, 8192)
		for {
			n, err := resp.Body.Read(buf)
			if n != 0 {
				if _, e := w.Write(buf[:n]); e != nil || controller.Flush() != nil {
					return
				}
			}
			if err != nil {
				return
			}
		}
	}))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.RawQuery != "" {
			http.NotFound(w, r)
			return
		}
		if path == "" || p.APIKey == "" || !models[p.DefaultModel] {
			http.Error(w, "The server has no multiplayer API key.", http.StatusServiceUnavailable)
			return
		}
		if r.Method == http.MethodGet && r.URL.Path == "/models" {
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(struct {
				Provider string   `json:"provider"`
				Models   []string `json:"models"`
				Default  string   `json:"default_model"`
			}{p.Provider, p.Models, p.DefaultModel})
			return
		}
		if r.Method != http.MethodPost || r.URL.Path != path {
			http.NotFound(w, r)
			return
		}
		inference.ServeHTTP(w, r)
	})
}

func upstreamClient() *http.Client {
	// Use a direct TLS connection only, never proxy configuration inherited
	// from the environment, and never follow a provider redirect.
	return &http.Client{Timeout: 5 * time.Minute, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }, Transport: &http.Transport{
		Proxy:               func(*http.Request) (*url.URL, error) { return nil, nil },
		DialContext:         (&net.Dialer{Timeout: 10 * time.Second}).DialContext,
		TLSHandshakeTimeout: 10 * time.Second, ResponseHeaderTimeout: time.Minute, IdleConnTimeout: time.Minute, MaxIdleConnsPerHost: 16,
	}}
}

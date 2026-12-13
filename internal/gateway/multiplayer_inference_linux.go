//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/anthropickey"
)

// MultiplayerInference is installed only on a private Unix listener. The
// gateway already holds site credentials; this credential has no seed path.
// A peer is a server user, not necessarily a Habitat-managed turn.
type MultiplayerInference struct {
	Provider     string   `json:"provider"`
	APIKey       string   `json:"api_key"`
	Models       []string `json:"models"`
	DefaultModel string   `json:"default_model"`
}

func (p MultiplayerInference) endpoint() (path, upstream string) {
	switch p.Provider {
	case "openai":
		return "/v1/responses", "https://api.openai.com/v1/responses"
	case "anthropic":
		return "/v1/messages", "https://api.anthropic.com/v1/messages"
	default:
		return "", ""
	}
}

func (p MultiplayerInference) inferenceHandler(admitted func(*http.Request) bool, client *http.Client, upstream string, log *slog.Logger) http.Handler {
	path, _ := p.endpoint()
	models := make(map[string]bool, len(p.Models))
	for _, model := range p.Models {
		models[model] = true
	}
	active := make(chan struct{}, 16)
	var scopeReported sync.Once
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if !admitted(r) || r.URL.RawQuery != "" {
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
		select {
		case active <- struct{}{}:
			defer func() { <-active }()
		default:
			http.Error(w, "The multiplayer model is busy.", http.StatusTooManyRequests)
			return
		}
		var body map[string]json.RawMessage
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<20))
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
	})
}

func multiplayerHTTPClient() *http.Client {
	// Use a direct TLS connection only, never proxy configuration inherited
	// from the environment, and never follow a provider redirect.
	return &http.Client{Timeout: 5 * time.Minute, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }, Transport: &http.Transport{
		Proxy:               func(*http.Request) (*url.URL, error) { return nil, nil },
		DialContext:         (&net.Dialer{Timeout: 10 * time.Second}).DialContext,
		TLSHandshakeTimeout: 10 * time.Second, ResponseHeaderTimeout: time.Minute, IdleConnTimeout: time.Minute, MaxIdleConnsPerHost: 16,
	}}
}

// Bound connections before net/http allocates per-connection state, and
// release the slot when the server closes the connection.
type multiplayerListener struct {
	*net.UnixListener
	slots chan struct{}
}

type multiplayerConn struct {
	*net.UnixConn
	slots chan struct{}
	once  sync.Once
}

func (l *multiplayerListener) Accept() (net.Conn, error) {
	for {
		conn, err := l.AcceptUnix()
		if err != nil {
			return nil, err
		}
		select {
		case l.slots <- struct{}{}:
			return &multiplayerConn{UnixConn: conn, slots: l.slots}, nil
		default:
			_ = conn.Close()
		}
	}
}

func (c *multiplayerConn) Close() error {
	err := c.UnixConn.Close()
	c.once.Do(func() { <-c.slots })
	return err
}

// ServeMultiplayerInference serves only a caller-authenticated Unix listener.
// The listener's connection context supplies the admitted kernel peer, not an
// HTTP header, host name or any part of the upstream payload.
func (p MultiplayerInference) ServeMultiplayerInference(ctx context.Context, ln *net.UnixListener, admit func(context.Context, *net.UnixConn) bool, log *slog.Logger) error {
	_, upstream := p.endpoint()
	type peerKey struct{}
	checks := make(chan struct{}, 4)
	srv := &http.Server{
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 30 * time.Second, WriteTimeout: 6 * time.Minute, IdleTimeout: 10 * time.Second, MaxHeaderBytes: 8 << 10,
		ConnContext: func(ctx context.Context, conn net.Conn) context.Context {
			if peer, ok := conn.(*multiplayerConn); ok {
				return context.WithValue(ctx, peerKey{}, peer.UnixConn)
			}
			return ctx
		},
		Handler: p.inferenceHandler(func(r *http.Request) bool {
			peer, _ := r.Context().Value(peerKey{}).(*net.UnixConn)
			if peer == nil {
				return false
			}
			// Admission itself calls the broker: do not let contention on
			// the inference socket consume unbounded broker concurrency.
			select {
			case checks <- struct{}{}:
				defer func() { <-checks }()
				return admit(r.Context(), peer)
			default:
				return false
			}
		}, multiplayerHTTPClient(), upstream, log),
	}
	stop := context.AfterFunc(ctx, func() { _ = srv.Close() })
	defer stop()
	err := srv.Serve(&multiplayerListener{UnixListener: ln, slots: make(chan struct{}, 64)})
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}

//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"time"
)

// MultiplayerInference is installed only on a private Unix listener. The
// gateway already holds site credentials; this credential has no seed path.
// A peer is a server user, not necessarily a Habitat-managed turn.
type MultiplayerInference struct {
	APIKey       string   `json:"api_key"`
	Models       []string `json:"models"`
	DefaultModel string   `json:"default_model"`
}

const multiplayerUpstream = "https://api.openai.com/v1/responses"

func (p MultiplayerInference) inferenceHandler(admitted func(*http.Request) bool, client *http.Client, upstream string) http.Handler {
	models := make(map[string]bool, len(p.Models))
	for _, model := range p.Models {
		models[model] = true
	}
	active := make(chan struct{}, 16)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if !admitted(r) || r.URL.RawQuery != "" {
			http.NotFound(w, r)
			return
		}
		if p.APIKey == "" || !models[p.DefaultModel] {
			http.Error(w, "The server has no multiplayer API key.", http.StatusServiceUnavailable)
			return
		}
		if r.Method == http.MethodGet && r.URL.Path == "/models" {
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(struct {
				Models  []string `json:"models"`
				Default string   `json:"default_model"`
			}{p.Models, p.DefaultModel})
			return
		}
		if r.Method != http.MethodPost || r.URL.Path != "/v1/responses" {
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
		var model string
		if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || json.Unmarshal(body["model"], &model) != nil || !models[model] {
			http.Error(w, "The multiplayer model is not allowed.", http.StatusBadRequest)
			return
		}
		// Re-encode the validated model exactly once; do not let upstream and
		// the holder make different decisions about duplicate JSON members.
		// Do not permit a caller to change the billing project via headers.
		body["store"] = json.RawMessage(`false`)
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
		req.Header.Set("Authorization", "Bearer "+p.APIKey)
		resp, err := client.Do(req)
		if err != nil {
			http.Error(w, "The multiplayer model is unavailable.", http.StatusBadGateway)
			return
		}
		defer resp.Body.Close()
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

// ServeMultiplayerInference serves only a caller-authenticated Unix listener.
// The listener's connection context supplies the admitted kernel peer, not an
// HTTP header, host name or any part of the upstream payload.
func (p MultiplayerInference) ServeMultiplayerInference(ctx context.Context, ln *net.UnixListener, admit func(context.Context, *net.UnixConn) bool) error {
	type peerKey struct{}
	srv := &http.Server{
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 30 * time.Second, WriteTimeout: 6 * time.Minute, IdleTimeout: 10 * time.Second, MaxHeaderBytes: 8 << 10,
		ConnContext: func(ctx context.Context, conn net.Conn) context.Context {
			if unix, ok := conn.(*net.UnixConn); ok {
				return context.WithValue(ctx, peerKey{}, unix)
			}
			return ctx
		},
		Handler: p.inferenceHandler(func(r *http.Request) bool {
			peer, _ := r.Context().Value(peerKey{}).(*net.UnixConn)
			return peer != nil && admit(r.Context(), peer)
		}, multiplayerHTTPClient(), multiplayerUpstream),
	}
	stop := context.AfterFunc(ctx, func() { _ = srv.Close() })
	defer stop()
	err := srv.Serve(ln)
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}

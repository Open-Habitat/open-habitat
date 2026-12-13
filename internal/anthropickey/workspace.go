// Package anthropickey recognizes Anthropic's refusal of an organization key
// when no workspace header was sent. It never returns upstream error text.
package anthropickey

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"
)

const (
	TurnFailure     = "server_model_key_refused"
	PersonMessage   = "The server's model key was refused. Ask your administrator."
	OperatorMessage = "The Anthropic API key is organization-scoped. Use a workspace-scoped key from the Claude Console."
)

var ErrWorkspaceScope = errors.New(OperatorMessage)

// WorkspaceRefused consumes a bounded error body, and only for HTTP 400.
// Call it only on an Anthropic request that did not send a workspace header.
func WorkspaceRefused(resp *http.Response) bool {
	if resp.StatusCode != http.StatusBadRequest {
		return false
	}
	const limit = 16 << 10
	body, err := io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err != nil || len(body) > limit {
		return false
	}
	var failure struct {
		Error struct {
			Type    string `json:"type"`
			Message string `json:"message"`
		} `json:"error"`
	}
	return json.Unmarshal(body, &failure) == nil && failure.Error.Type == "invalid_request_error" &&
		strings.Contains(failure.Error.Message, "anthropic-workspace-id")
}

var directTransport = &http.Transport{}

// Probe checks key scope with one non-inference request. Other failures are
// inconclusive: do not make a local change depend on provider availability.
func Probe(ctx context.Context, key string) bool {
	return probe(ctx, directTransport, key)
}

func probe(ctx context.Context, transport http.RoundTripper, key string) bool {
	client := http.Client{
		Transport: transport, Timeout: 3 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://api.anthropic.com/v1/models?limit=1", nil)
	if err != nil {
		return false
	}
	req.Header.Set("X-API-Key", key)
	req.Header.Set("Anthropic-Version", "2023-06-01")
	resp, err := client.Do(req)
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	return WorkspaceRefused(resp)
}

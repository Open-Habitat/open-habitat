package anthropickey

import (
	"io"
	"net/http"
	"strings"
	"testing"
)

const scopeError = `{"type":"error","error":{"type":"invalid_request_error","message":"This key needs the anthropic-workspace-id header."}}`

func TestWorkspaceRefused(t *testing.T) {
	for _, tc := range []struct {
		name   string
		status int
		body   string
		want   bool
	}{
		{"organization scope", 400, scopeError, true},
		{"unrelated 400", 400, strings.Replace(scopeError, "anthropic-workspace-id", "other", 1), false},
		{"wrong type", 400, strings.Replace(scopeError, "invalid_request_error", "other", 1), false},
		{"wrong status", 401, scopeError, false},
		{"malformed", 400, scopeError + "{", false},
		{"unbounded", 400, strings.Repeat(" ", 16<<10) + scopeError, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			resp := &http.Response{StatusCode: tc.status, Body: io.NopCloser(strings.NewReader(tc.body))}
			if got := WorkspaceRefused(resp); got != tc.want {
				t.Fatalf("got %v, want %v", got, tc.want)
			}
		})
	}
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestProbeSendsOnlyANonInferenceRequestAndDoesNotRedirect(t *testing.T) {
	for _, status := range []int{200, 400, 307} {
		calls := 0
		transport := roundTripFunc(func(r *http.Request) (*http.Response, error) {
			calls++
			if r.URL.String() != "https://api.anthropic.com/v1/models?limit=1" || r.Method != "GET" || r.Body != nil || r.Header.Get("x-api-key") != "synthetic-key" || r.Header.Get("anthropic-version") == "" || r.Header.Get("anthropic-workspace-id") != "" {
				t.Error("unexpected probe request")
			}
			return &http.Response{StatusCode: status, Header: http.Header{"Location": {"https://example.test/"}}, Body: io.NopCloser(strings.NewReader(scopeError))}, nil
		})
		if got := probe(t.Context(), transport, "synthetic-key"); got != (status == 400) || calls != 1 {
			t.Errorf("HTTP %d: calls %d, refused %v", status, calls, got)
		}
	}
}

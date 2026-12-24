package slackread

import (
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
)

type fixtureRoundTrip func(*http.Request) (*http.Response, error)

func (f fixtureRoundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestSlackSearchUsesOnlyGrantedTypes(t *testing.T) {
	binding := Binding{Sentinel: "ohp_0123456789ABCDEF0123456789ABCDEF", Scopes: []string{"search:read.private", "search:read.users"}}
	query := Query{TeamID: "TDEMO", Operation: "search", Query: "from:someone demo", Cursor: "opaque+next"}
	content, err := call(t.Context(), fixtureRoundTrip(func(r *http.Request) (*http.Response, error) {
		if r.Method != "POST" || r.URL.String() != "https://slack.com/api/assistant.search.context" || r.Header.Get("Authorization") != "Bearer "+binding.Sentinel {
			t.Fatal("wrong Slack request")
		}
		if r.ParseForm() != nil || r.Form.Get("channel_types") != "private_channel" || r.Form.Get("content_types") != "messages,channels,users" || r.Form.Get("query") != query.Query || r.Form.Get("cursor") != query.Cursor {
			t.Fatal("incorrect scoped search request")
		}
		return &http.Response{
			StatusCode: 200,
			Header:     http.Header{"X-Oauth-Scopes": {"identify,search:read.private,search:read.users"}},
			Body:       io.NopCloser(strings.NewReader(`{"ok":true,"messages":["test message","xoxp\u002dSYNTHETIC"]}`)),
		}, nil
	}), binding, query)
	if err != nil || !strings.Contains(string(content), "test message") || strings.Contains(string(content), "SYNTHETIC") {
		t.Fatal("search or response redaction failed", err)
	}
	binding.Scopes = []string{"channels:history"}
	if _, err := call(t.Context(), fixtureRoundTrip(func(*http.Request) (*http.Response, error) {
		t.Fatal("search without scopes reached provider")
		return nil, nil
	}), binding, query); !errors.Is(err, ErrMissingScope) {
		t.Fatal(err)
	}
}

func TestSlackReadRateLimitDoesNotRetry(t *testing.T) {
	count := 0
	_, err := call(context.Background(), fixtureRoundTrip(func(r *http.Request) (*http.Response, error) {
		count++
		return &http.Response{StatusCode: 429, Header: http.Header{"Retry-After": {"8"}}, Body: io.NopCloser(strings.NewReader(`{"ok":false}`))}, nil
	}), Binding{Sentinel: "ohp_0123456789ABCDEF0123456789ABCDEF", Scopes: []string{"channels:read"}}, Query{TeamID: "TDEMO", Operation: "channels"})
	var limited RateLimited
	if !errors.As(err, &limited) || limited.Seconds != 8 || count != 1 {
		t.Fatal("Slack rate limit was not surfaced as one attempt", err)
	}
}

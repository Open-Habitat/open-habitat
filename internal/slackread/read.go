// Package slackread implements the fixed read-only Slack Web API surface.
package slackread

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
)

const SettingsPath = "/api/v1/slack"
const HandoffPath = "/internal/v1/slack/sentinel"
const AgentPath = "/agent/v1/slack/read"

// Handoff crosses to the mapped daemon. There is deliberately no field for
// the upstream token or any provider reply.
type Handoff struct {
	TeamID  string   `json:"team_id"`
	Binding *Binding `json:"binding,omitempty"`
}

type Binding struct {
	Sentinel string   `json:"sentinel"`
	Scopes   []string `json:"scopes"`
}

func (b Binding) Valid() bool {
	allowed := integrationapps.SlackReadScopes()
	if !ValidSentinel(b.Sentinel) || len(b.Scopes) == 0 || len(b.Scopes) > len(allowed) {
		return false
	}
	for i, scope := range b.Scopes {
		if !slices.Contains(allowed, scope) || slices.Contains(b.Scopes[:i], scope) {
			return false
		}
	}
	return true
}

func (b Binding) channelTypes(scopes ...string) []string {
	types := []string{"public_channel", "private_channel", "im", "mpim"}
	var visible []string
	for i, scope := range scopes {
		if slices.Contains(b.Scopes, scope) {
			visible = append(visible, types[i])
		}
	}
	return visible
}

type Route struct{ Method, Path string }

var routes = map[string]Route{
	"channels": {http.MethodGet, "/api/conversations.list"},
	"history":  {http.MethodGet, "/api/conversations.history"},
	"thread":   {http.MethodGet, "/api/conversations.replies"},
	"search":   {http.MethodPost, "/api/assistant.search.context"},
}

// Routes is also the entire iron substitution allowlist. Additions here
// deliberately require review of what the Slack endpoint can do.
func Routes() []Route {
	return []Route{routes["channels"], routes["history"], routes["thread"], routes["search"]}
}

var sentinelRE = regexp.MustCompile(`^ohp_[A-Za-z0-9_-]{32}$`)
var channelRE = regexp.MustCompile(`^[CDG][A-Z0-9]{1,63}$`)
var timestampRE = regexp.MustCompile(`^[0-9]{1,20}\.[0-9]{1,8}$`)
var redactRE = regexp.MustCompile(`(?:xoxp-[A-Za-z0-9-]+|ohp_[A-Za-z0-9_-]{32})`)

func ValidSentinel(s string) bool { return sentinelRE.MatchString(s) }

type Query struct {
	TeamID    string `json:"team_id"`
	Operation string `json:"operation"`
	Channel   string `json:"channel,omitempty"`
	Thread    string `json:"thread,omitempty"`
	Query     string `json:"query,omitempty"`
	Cursor    string `json:"cursor,omitempty"`
}

func (q Query) Valid() bool {
	if !integrationapps.ValidSlackWorkspaceID(q.TeamID) || len(q.Cursor) > 1024 || !utf8.ValidString(q.Cursor) || strings.ContainsAny(q.Cursor, "\x00\r\n") {
		return false
	}
	switch q.Operation {
	case "channels":
		return q.Channel == "" && q.Thread == "" && q.Query == ""
	case "history":
		return channelRE.MatchString(q.Channel) && q.Thread == "" && q.Query == ""
	case "thread":
		return channelRE.MatchString(q.Channel) && timestampRE.MatchString(q.Thread) && q.Query == ""
	case "search":
		return q.Channel == "" && q.Thread == "" && len(q.Query) <= 2000 && utf8.ValidString(q.Query) && strings.TrimSpace(q.Query) != "" && !strings.ContainsRune(q.Query, 0)
	}
	return false
}

var ErrUnavailable = errors.New("slack_unavailable")
var ErrInvalidQuery = errors.New("invalid_request")
var ErrMissingScope = errors.New("slack_missing_scope")

type RateLimited struct{ Seconds int }

func (RateLimited) Error() string { return "slack_rate_limited" }

// Read has no direct/provider-system-trust path, even when iron isn't running.
func Read(ctx context.Context, ironDir string, binding Binding, q Query) (json.RawMessage, error) {
	if !q.Valid() {
		return nil, ErrInvalidQuery
	}
	if !binding.Valid() {
		return nil, ErrUnavailable
	}
	proxy, err := os.ReadFile(filepath.Join(ironDir, "proxy"))
	if err != nil {
		return nil, ErrUnavailable
	}
	addr := strings.TrimSpace(string(proxy))
	host, port, err := net.SplitHostPort(addr)
	n, portErr := strconv.Atoi(port)
	if err != nil || portErr != nil || n < 1 || n > 65535 || host != "127.0.0.1" {
		return nil, ErrUnavailable
	}
	ca, err := os.ReadFile(filepath.Join(ironDir, "ca.crt"))
	if err != nil {
		return nil, ErrUnavailable
	}
	roots := x509.NewCertPool()
	if !roots.AppendCertsFromPEM(ca) {
		return nil, ErrUnavailable
	}
	transport := &http.Transport{
		Proxy:             http.ProxyURL(&url.URL{Scheme: "http", Host: addr}),
		TLSClientConfig:   &tls.Config{RootCAs: roots, MinVersion: tls.VersionTLS12},
		DisableKeepAlives: true,
	}
	return call(ctx, transport, binding, q)
}

func call(ctx context.Context, transport http.RoundTripper, binding Binding, q Query) (json.RawMessage, error) {
	route := routes[q.Operation]
	values := url.Values{"limit": {"20"}}
	if q.Cursor != "" {
		values.Set("cursor", q.Cursor)
	}
	switch q.Operation {
	case "channels":
		types := binding.channelTypes("channels:read", "groups:read", "im:read", "mpim:read")
		if len(types) == 0 {
			return nil, ErrMissingScope
		}
		values.Set("types", strings.Join(types, ","))
		values.Set("exclude_archived", "true")
	case "history", "thread":
		values.Set("channel", q.Channel)
		if q.Thread != "" {
			values.Set("ts", q.Thread)
		}
	case "search":
		var content []string
		types := binding.channelTypes("search:read.public", "search:read.private", "search:read.im", "search:read.mpim")
		if len(types) > 0 {
			values.Set("channel_types", strings.Join(types, ","))
			content = append(content, "messages", "channels")
		}
		if slices.Contains(binding.Scopes, "search:read.users") {
			content = append(content, "users")
		}
		if len(content) == 0 {
			return nil, ErrMissingScope
		}
		values.Set("query", q.Query)
		values.Set("content_types", strings.Join(content, ","))
	}
	endpoint := "https://slack.com" + route.Path
	var body io.Reader
	if route.Method == http.MethodGet {
		endpoint += "?" + values.Encode()
	} else {
		body = strings.NewReader(values.Encode())
	}
	req, err := http.NewRequestWithContext(ctx, route.Method, endpoint, body)
	if err != nil {
		return nil, ErrUnavailable
	}
	req.Header.Set("Authorization", "Bearer "+binding.Sentinel)
	if body != nil {
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	}
	client := &http.Client{Transport: transport, Timeout: 15 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := client.Do(req)
	if err != nil {
		return nil, ErrUnavailable
	}
	defer res.Body.Close()
	if res.StatusCode == http.StatusTooManyRequests {
		seconds, _ := strconv.Atoi(res.Header.Get("Retry-After"))
		return nil, RateLimited{Seconds: max(0, seconds)}
	}
	if res.StatusCode != http.StatusOK {
		return nil, ErrUnavailable
	}
	const limit = 1 << 20
	raw, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if err != nil || len(raw) > limit {
		return nil, ErrUnavailable
	}
	var content map[string]any
	dec := json.NewDecoder(strings.NewReader(string(raw)))
	dec.UseNumber()
	if dec.Decode(&content) != nil || dec.Decode(new(any)) != io.EOF {
		return nil, ErrUnavailable
	}
	if ok, _ := content["ok"].(bool); !ok {
		if content["error"] == "missing_scope" {
			return nil, ErrMissingScope
		}
		return nil, ErrUnavailable
	}
	clean, err := json.Marshal(content)
	if err != nil {
		return nil, ErrUnavailable
	}
	// Provider errors never leave this client; defensively redact credentials
	// accidentally included in successful provider content, too.
	return redactRE.ReplaceAll(clean, []byte("[redacted]")), nil
}

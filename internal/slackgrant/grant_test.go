package slackgrant

import (
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
)

const (
	callback   = "https://habitat.example/slack/callback"
	code       = "synthetic.code-123"
	secret     = "synthetic-app-secret"
	token      = "xoxp-synthetic-first"
	otherToken = "xoxp-synthetic-second"
	exchangeOK = `{"ok":true,"team":{"id":"TDEMO"},"is_enterprise_install":false,"authed_user":{"id":"UDEMO","access_token":"xoxp-synthetic-first","token_type":"user","scope":"identify,channels:read"}}`
	probeOK    = `{"ok":true,"team_id":"TDEMO","user_id":"UDEMO"}`
	scopes     = "search:read.public,search:read.private,search:read.im,search:read.mpim,search:read.users,channels:history,groups:history,im:history,mpim:history,channels:read,groups:read,im:read,mpim:read,users:read"
)

var binding = Binding{"person-example", "session-example", "TDEMO"}

type transport func(*http.Request) (*http.Response, error)

func (f transport) RoundTrip(req *http.Request) (*http.Response, error) { return f(req) }

func manager(t *testing.T, f transport) *Manager {
	t.Helper()
	apps, err := integrationapps.ReadSlackApps([]byte(`{
		"TDEMO":{"label":"Demo","client_id":"101.202","client_secret":"` + secret + `","redirect_uri":"` + callback + `"},
		"TOTHER":{"label":"Other","client_id":"303.404","client_secret":"other-synthetic","redirect_uri":"` + callback + `"}
	}`))
	if err != nil {
		t.Fatal(err)
	}
	m, err := New(binding.Person, apps, f)
	if err != nil {
		t.Fatal(err)
	}
	return m
}

func response(status int, body, observed string) (*http.Response, error) {
	h := make(http.Header)
	if observed != "" {
		if observed != "identify" {
			observed = "identify," + observed
		}
		h.Set("X-OAuth-Scopes", observed)
	}
	return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(body)), Header: h}, nil
}

func outcome(t *testing.T, got, want Outcome) {
	t.Helper()
	if got != want {
		t.Errorf("outcome = %q, want %q", got, want)
	}
}

func begin(t *testing.T, m *Manager) string {
	t.Helper()
	link, out := m.Begin(binding)
	if out != Pending {
		t.Fatalf("begin: %s", out)
	}
	u, err := url.Parse(link)
	if err != nil {
		t.Fatal("invalid authorize URL")
	}
	q := u.Query()
	if u.Scheme != "https" || u.Host != "slack.com" || u.Path != "/oauth/v2/authorize" || u.User != nil || u.Fragment != "" ||
		q.Get("user_scope") != scopes || q.Get("team") != "TDEMO" || q.Get("state") == "" || q.Get("client_id") != "101.202" ||
		q.Get("redirect_uri") != callback || len(q) != 5 || strings.Contains(link, secret) {
		t.Fatal("unexpected authorize target or parameters")
	}
	return q.Get("state")
}

func paste(state string) string { return callback + "?code=" + code + "&state=" + state }

func checkRequest(t *testing.T, req *http.Request, method, path, wantToken string) {
	t.Helper()
	if req.Method != method || req.URL.String() != "https://slack.com"+path || req.Header.Get("Cookie") != "" {
		t.Error("unexpected Slack API target or method")
	}
	if wantToken != "" {
		if req.Header.Get("Authorization") != "Bearer "+wantToken || req.Body != nil {
			t.Error("expected only the chosen user credential, as a bearer header")
		}
		return
	}
	id, password, ok := req.BasicAuth()
	if !ok || id != "101.202" || password != secret || req.Header.Get("Content-Type") != "application/x-www-form-urlencoded" {
		t.Error("missing exchange authentication")
	}
	if err := req.ParseForm(); err != nil || req.PostForm.Get("redirect_uri") != callback || req.PostForm.Get("code") != code || len(req.PostForm) != 2 {
		t.Error("unexpected exchange form")
	}
}

func TestGrantLifecycle(t *testing.T) {
	ctx := t.Context()
	exchangeBody, probeBody, observed, revokeBody, bearerToken := exchangeOK, probeOK, scopes, `{"ok":true,"revoked":true}`, token
	exchanges, probes, revokes := 0, 0, 0
	var previousProbe string
	m := manager(t, func(req *http.Request) (*http.Response, error) {
		switch req.URL.Path {
		case "/api/oauth.v2.access":
			checkRequest(t, req, http.MethodPost, "/api/oauth.v2.access", "")
			exchanges++
			return response(200, exchangeBody, "")
		case "/api/auth.test":
			probes++
			if previousProbe != "" && req.Header.Get("Authorization") == "Bearer "+token {
				checkRequest(t, req, http.MethodPost, "/api/auth.test", token)
				return response(200, previousProbe, scopes)
			}
			checkRequest(t, req, http.MethodPost, "/api/auth.test", bearerToken)
			return response(200, probeBody, observed)
		case "/api/auth.revoke":
			checkRequest(t, req, http.MethodGet, "/api/auth.revoke", bearerToken)
			revokes++
			return response(200, revokeBody, "")
		default:
			t.Error("unexpected Slack request")
			return nil, errors.New("unexpected request")
		}
	})
	outcome(t, m.Status(ctx, binding), Disconnected)
	// The success may carry an unrelated bot credential or enterprise
	// membership. Neither is the delegated grant.
	exchangeBody = strings.Replace(exchangeOK, `"is_enterprise_install":false,`, `"access_token":"xoxb-synthetic","token_type":"bot","enterprise":{"id":"EDEMO"},`, 1)
	pasted := paste(begin(t, m))
	outcome(t, m.Complete(ctx, binding, pasted), Connected)
	outcome(t, m.Complete(ctx, binding, pasted), InvalidAttempt)
	outcome(t, m.Status(ctx, binding), Connected)
	if exchanges != 1 || probes != 2 {
		t.Fatalf("unverified grant or duplicate exchange: %d exchanges, %d probes", exchanges, probes)
	}

	// A different Slack user must not replace the first grant even if the
	// new token is otherwise valid in the same workspace.
	exchangeBody = strings.ReplaceAll(strings.ReplaceAll(exchangeOK, "UDEMO", "UDIFFERENT"), token, otherToken)
	outcome(t, m.Complete(ctx, binding, paste(begin(t, m))), Refused)
	outcome(t, m.Status(ctx, binding), Connected)
	probeBody = `{"ok":false,"error":"token_expired"}`
	outcome(t, m.Status(ctx, binding), Expired)
	probeBody = `{"ok":false,"error":"token_revoked"}`
	outcome(t, m.Status(ctx, binding), Revoked)
	probeBody = `{"ok":false,"error":"ratelimited"}`
	outcome(t, m.Status(ctx, binding), Retryable)
	probeBody = `{"ok":false,"error":"invalid_auth"}`
	outcome(t, m.Status(ctx, binding), Retryable)
	probeBody = probeOK
	outcome(t, m.Status(ctx, binding), Connected)

	// A distinct token cannot overwrite an old, still-live credential. The
	// same Slack identity can reconnect with it after explicit invalidity.
	exchangeBody, bearerToken, previousProbe = strings.ReplaceAll(exchangeOK, token, otherToken), otherToken, probeOK
	outcome(t, m.Complete(ctx, binding, paste(begin(t, m))), DisconnectRequired)
	previousProbe = `{"ok":false,"error":"invalid_auth"}`
	outcome(t, m.Complete(ctx, binding, paste(begin(t, m))), Retryable)
	previousProbe = `{"ok":false,"error":"token_expired"}`
	outcome(t, m.Status(ctx, binding), Expired) // Still checking the old token.
	outcome(t, m.Complete(ctx, binding, paste(begin(t, m))), Connected)
	observed = "channels:read"
	outcome(t, m.Status(ctx, binding), Incomplete)
	for _, v := range []string{fmt.Sprint(m), fmt.Sprintf("%#v", m)} {
		if strings.Contains(v, secret) || strings.Contains(v, token) || strings.Contains(v, otherToken) {
			t.Fatal("manager diagnostics exposed credentials")
		}
	}
	outcome(t, m.Disconnect(ctx, binding), Disconnected)
	outcome(t, m.Status(ctx, binding), Disconnected)
	outcome(t, m.Disconnect(ctx, binding), Disconnected)
	if revokes != 1 {
		t.Fatalf("revocation count = %d, want 1", revokes)
	}
	exchangeBody = strings.ReplaceAll(exchangeOK, "UDEMO", "UDIFFERENT")
	outcome(t, m.Complete(ctx, binding, paste(begin(t, m))), Refused)
	outcome(t, m.Status(ctx, binding), Disconnected)
}

func TestCallbackBindsExactRedirectAndLease(t *testing.T) {
	ctx := t.Context()
	m := manager(t, func(*http.Request) (*http.Response, error) {
		t.Error("invalid callback or denial contacted Slack")
		return nil, errors.New("unexpected request")
	})
	now := time.Now()
	m.now = func() time.Time { return now }
	state := begin(t, m)
	good := paste(state)
	denial := callback + "?error=access_denied&state=" + state
	for _, b := range []Binding{
		{"person-other", binding.Session, binding.Workspace},
		{binding.Person, "session-other", binding.Workspace},
		{binding.Person, "", binding.Workspace},
		{binding.Person, binding.Session, "TOTHER"}, // same callback but a different registration
	} {
		outcome(t, m.Complete(ctx, b, good), InvalidAttempt)
		outcome(t, m.Complete(ctx, b, denial), InvalidAttempt)
	}
	for _, raw := range []string{
		strings.Replace(denial, "https:", "http:", 1),
		strings.Replace(denial, "habitat.example", "evil.example", 1),
		strings.Replace(good, "habitat.example", "HABITAT.example", 1),
		strings.Replace(good, "habitat.example", "habitat.example:443", 1),
		strings.Replace(good, "habitat.example", "user@habitat.example", 1),
		strings.Replace(good, "/slack/", "/%73lack/", 1),
		strings.Replace(good, "/slack/", "/other/../slack/", 1),
		strings.Replace(good, "callback?", "callback/?", 1),
		good + "#", good + "&code=" + code, good + "&%63ode=" + code,
		good + "&%73tate=" + state, good + "&error=access_denied", denial + "&error=access_denied",
		good + "&malformed=%GG", callback + "?code=&state=" + state,
		callback + "?code=" + code, callback + "?state=" + state,
		callback + "?code=%0D%0A&state=" + state, paste("wrong-state"),
	} {
		outcome(t, m.Complete(ctx, binding, raw), InvalidAttempt)
	}
	outcome(t, m.Complete(ctx, binding, denial), Refused)
	outcome(t, m.Complete(ctx, binding, good), InvalidAttempt)
	old, newer := begin(t, m), begin(t, m)
	outcome(t, m.Complete(ctx, binding, paste(old)), InvalidAttempt)
	now = now.Add(5 * time.Minute)
	outcome(t, m.Complete(ctx, binding, paste(newer)), InvalidAttempt)
	pending := begin(t, m)
	outcome(t, m.Disconnect(ctx, binding), Disconnected)
	outcome(t, m.Complete(ctx, binding, paste(pending)), InvalidAttempt)
}

func TestNoRegistration(t *testing.T) {
	m, err := New(binding.Person, nil, transport(func(*http.Request) (*http.Response, error) {
		t.Error("unconfigured workspace contacted Slack")
		return nil, errors.New("unexpected request")
	}))
	if err != nil {
		t.Fatal(err)
	}
	link, out := m.Begin(binding)
	outcome(t, out, NotConfigured)
	if link != "" {
		t.Error("unconfigured workspace returned an authorize URL")
	}
	outcome(t, m.Complete(t.Context(), binding, paste("synthetic-state")), NotConfigured)
	outcome(t, m.Status(t.Context(), binding), NotConfigured)
	outcome(t, m.Disconnect(t.Context(), binding), NotConfigured)
}

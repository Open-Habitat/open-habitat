package slackgrant

import (
	"context"
	"encoding/json/jsontext"
	json "encoding/json/v2"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
)

const (
	slackOrigin = "https://slack.com"
	maxReply    = 64 << 10
)

type reply struct {
	OK    *bool  `json:"ok"`
	Error string `json:"error"`
}

type rotationFields struct {
	RefreshToken jsontext.Value `json:"refresh_token"`
	ExpiresIn    jsontext.Value `json:"expires_in"`
}

func (r rotationFields) present() bool { return r.RefreshToken != nil || r.ExpiresIn != nil }

type exchangeReply struct {
	reply          `json:",inline"`
	rotationFields `json:",inline"`
	Enterprise     bool `json:"is_enterprise_install"`
	Team           struct {
		ID string `json:"id"`
	} `json:"team"`
	User struct {
		rotationFields `json:",inline"`
		ID             string `json:"id"`
		Token          string `json:"access_token"`
		Type           string `json:"token_type"`
		Scope          string `json:"scope"`
	} `json:"authed_user"`
}

type probeReply struct {
	reply      `json:",inline"`
	Team       string `json:"team_id"`
	User       string `json:"user_id"`
	Bot        string `json:"bot_id"`
	Enterprise bool   `json:"is_enterprise_install"`
}

type revokeReply struct {
	reply   `json:",inline"`
	Revoked bool `json:"revoked"`
}

var (
	slackUserID    = regexp.MustCompile(`^[UW][A-Z0-9]{1,63}$`)
	slackUserToken = regexp.MustCompile(`^xoxp-[A-Za-z0-9-]{1,1000}$`)
	slackScopeName = regexp.MustCompile(`^[a-z][a-z0-9_.:-]{0,63}$`)
)

// Identity is the safe subset of auth.test used for workspace confirmation.
type Identity struct {
	TeamID string `json:"team_id"`
	UserID string `json:"user_id"`
}

func ValidUserToken(token string) bool { return slackUserToken.MatchString(token) }
func (i Identity) Valid() bool {
	return integrationapps.ValidSlackWorkspaceID(i.TeamID) && slackUserID.MatchString(i.UserID)
}

type PastedGrant struct {
	Identity
	Scopes []string
}

type PastedRefusal struct {
	Code         string
	ExcessScopes []string
}

// MaxReportedScopes bounds diagnostics, not the scope check itself.
const MaxReportedScopes = 8

// ReportableScope recognizes plain scope names and excludes pasted-token text.
func ReportableScope(scope string) bool {
	return slackScopeName.MatchString(scope) && !strings.Contains(scope, "xoxp-")
}

// VerifyPasted accepts a nonempty subset of the read scopes. Unlike an OAuth
// flow, the app may have been intentionally installed with fewer permissions.
// Transport is injected only by synthetic tests; production uses direct TLS.
func VerifyPasted(ctx context.Context, token string, transport http.RoundTripper) (PastedGrant, *PastedRefusal) {
	if !ValidUserToken(token) {
		return PastedGrant{}, &PastedRefusal{Code: "slack_token_invalid"}
	}
	if transport == nil {
		// A proxy environment inherited by the service must not select who
		// receives the plaintext token during the trusted-side probe.
		t := &http.Transport{DisableKeepAlives: true, MaxResponseHeaderBytes: 16 << 10}
		defer t.CloseIdleConnections()
		transport = t
	}
	m := Manager{client: &http.Client{Transport: transport, Timeout: 10 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
	var p probeReply
	h, ok := m.call(ctx, http.MethodPost, "/api/auth.test", nil, bearer(token), &p)
	if !ok || !p.reply.coherent() {
		return PastedGrant{}, &PastedRefusal{Code: "slack_unavailable"}
	}
	if !*p.OK {
		switch p.Error {
		case "invalid_auth", "not_authed", "token_revoked", "token_expired", "account_inactive":
			return PastedGrant{}, &PastedRefusal{Code: "slack_token_invalid"}
		default:
			return PastedGrant{}, &PastedRefusal{Code: "slack_unavailable"}
		}
	}
	i := Identity{TeamID: p.Team, UserID: p.User}
	if p.Enterprise || p.Bot != "" || !i.Valid() {
		return PastedGrant{}, &PastedRefusal{Code: "slack_identity_invalid"}
	}
	out, scopes, excess := observedScopes(h.Values("X-OAuth-Scopes"))
	if out == Refused {
		return PastedGrant{}, &PastedRefusal{Code: "slack_excess_scopes", ExcessScopes: excess}
	}
	if len(scopes) == 0 {
		return PastedGrant{}, &PastedRefusal{Code: "slack_missing_scopes"}
	}
	return PastedGrant{Identity: i, Scopes: scopes}, nil
}

func (m *Manager) exchange(ctx context.Context, app integrationapps.SlackApp, code string) (user, token string, out Outcome) {
	var e exchangeReply
	_, ok := m.call(ctx, http.MethodPost, "/api/oauth.v2.access", url.Values{
		"code": {code}, "redirect_uri": {app.RedirectURI},
	}, func(req *http.Request) { req.SetBasicAuth(app.ClientID, app.ClientSecret()) }, &e)
	if !ok || !e.reply.coherent() {
		return "", "", Retryable
	}
	if !*e.OK {
		switch e.Error {
		case "code_expired":
			return "", "", Expired
		case "access_denied", "invalid_code", "invalid_grant", "invalid_client_id", "bad_client_secret",
			"bad_redirect_uri", "invalid_team_id", "cannot_install_an_org_installed_app", "workspace_denied_app",
			"enterprise_is_restricted", "no_permission", "team_access_not_granted", "two_factor_setup_required",
			"user_email_unverified":
			return "", "", Refused
		case "missing_scope", "no_scopes":
			return "", "", Incomplete
		default:
			return "", "", Retryable
		}
	}
	if e.Enterprise || e.rotationFields.present() || e.User.rotationFields.present() ||
		(e.Team.ID != "" && e.Team.ID != app.WorkspaceID) || (e.User.Type != "" && e.User.Type != "user") ||
		(e.User.Token != "" && !slackUserToken.MatchString(e.User.Token)) ||
		checkScopes([]string{e.User.Scope}) == Refused {
		return "", "", Refused
	}
	// Slack can omit is_enterprise_install on workspace installs, but
	// org-wide installs have no team. Require the exact team in either case.
	if e.Team.ID == "" || !slackUserID.MatchString(e.User.ID) || e.User.Type == "" || e.User.Token == "" {
		return "", "", Incomplete
	}
	return e.User.ID, e.User.Token, Connected
}

func (m *Manager) probe(ctx context.Context, workspace, user, token string) Outcome {
	var p probeReply
	h, ok := m.call(ctx, http.MethodPost, "/api/auth.test", nil, bearer(token), &p)
	if !ok || !p.reply.coherent() {
		return Retryable
	}
	if !*p.OK {
		if out := invalidToken(p.Error); out != "" {
			return out
		}
		if p.Error == "missing_scope" {
			return Incomplete
		}
		return Retryable
	}
	if p.Bot != "" || p.Enterprise || (p.Team != "" && p.Team != workspace) || (p.User != "" && p.User != user) {
		return Refused
	}
	if p.Team == "" || p.User == "" {
		return Incomplete
	}
	return checkScopes(h.Values("X-OAuth-Scopes"))
}

func checkScopes(headers []string) Outcome {
	out, _, _ := observedScopes(headers)
	return out
}

func observedScopes(headers []string) (Outcome, []string, []string) {
	missing := make(map[string]bool)
	for _, scope := range integrationapps.SlackReadScopes() {
		missing[scope] = true
	}
	var have, excess []string
	refused := false
	for _, values := range headers {
		for scope := range strings.SplitSeq(values, ",") {
			scope = strings.TrimSpace(scope)
			// Slack can report this implicit identity marker even though the
			// app did not request it. It contributes no read permission.
			if scope == "" || scope == "identify" {
				continue
			}
			absent, ok := missing[scope]
			if !ok {
				refused = true
				if len(excess) < MaxReportedScopes && ReportableScope(scope) && !slices.Contains(excess, scope) {
					excess = append(excess, scope)
				}
				continue
			}
			if absent {
				have = append(have, scope)
				missing[scope] = false
			}
		}
	}
	if refused {
		return Refused, nil, excess
	}
	if len(have) != len(missing) {
		return Incomplete, have, nil
	}
	return Connected, have, nil
}

func (m *Manager) revoke(ctx context.Context, token string) bool {
	var r revokeReply
	_, ok := m.call(ctx, http.MethodGet, "/api/auth.revoke", nil, bearer(token), &r)
	// Only definite invalidity or confirmed revocation releases the token.
	return ok && r.reply.coherent() && ((*r.OK && r.Revoked) ||
		(!*r.OK && !r.Revoked && invalidToken(r.Error) != ""))
}

func (r reply) coherent() bool { return r.OK != nil && (*r.OK == (r.Error == "")) }

func invalidToken(code string) Outcome {
	// Slack uses invalid_auth on Web API calls from disallowed source IPs
	// too. It is not proof that the token has stopped working.
	switch code {
	case "token_revoked":
		return Revoked
	case "token_expired":
		return Expired
	default:
		return ""
	}
}

func bearer(token string) func(*http.Request) {
	return func(req *http.Request) { req.Header.Set("Authorization", "Bearer "+token) }
}

// call accepts exactly one bounded JSON reply; JSON v2 matches field names
// case-sensitively and rejects duplicate keys. Request, decoding and transport
// errors may contain secrets (including Slack response bytes): none escape.
func (m *Manager) call(ctx context.Context, method, path string, form url.Values, authenticate func(*http.Request), dst any) (http.Header, bool) {
	var body io.Reader
	if form != nil {
		body = strings.NewReader(form.Encode())
	}
	req, err := http.NewRequestWithContext(ctx, method, slackOrigin+path, body)
	if err != nil {
		return nil, false
	}
	if form != nil {
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	}
	authenticate(req)
	res, err := m.client.Do(req)
	if err != nil {
		return nil, false
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, false
	}
	raw, err := io.ReadAll(io.LimitReader(res.Body, maxReply+1))
	if err != nil || len(raw) > maxReply || json.Unmarshal(raw, dst) != nil {
		return nil, false
	}
	return res.Header, true
}

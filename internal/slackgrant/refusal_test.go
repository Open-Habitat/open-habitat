package slackgrant

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"testing"
)

func TestUnverifiedGrantsAreNotRetained(t *testing.T) {
	for _, tc := range []struct {
		name, exchange, probe, header string
		want                          Outcome
	}{
		{"wrong exchange workspace", strings.ReplaceAll(exchangeOK, "TDEMO", "TOTHER"), "", "", Refused},
		{"org-wide install", strings.ReplaceAll(exchangeOK, "false", "true"), "", "", Refused},
		{"missing install workspace", strings.ReplaceAll(exchangeOK, `"team":{"id":"TDEMO"}`, `"team":null`), "", "", Incomplete},
		{"bot only", `{"ok":true,"team":{"id":"TDEMO"},"is_enterprise_install":false,"access_token":"xoxb-synthetic","token_type":"bot"}`, "", "", Incomplete},
		{"nested bot", strings.ReplaceAll(exchangeOK, "xoxp-", "xoxb-"), "", "", Refused},
		{"nested type mismatch", strings.ReplaceAll(exchangeOK, `"user"`, `"bot"`), "", "", Refused},
		{"rotating lifetime", strings.ReplaceAll(exchangeOK, `"authed_user":{`, `"authed_user":{"expires_in":3600,`), "", "", Refused},
		{"top-level refresh", strings.ReplaceAll(exchangeOK, `"authed_user":{`, `"refresh_token":"synthetic-refresh","authed_user":{`), "", "", Refused},
		{"rotating token type", strings.ReplaceAll(exchangeOK, "xoxp-", "xoxe.xoxp-"), "", "", Refused},
		{"exchange over ceiling", strings.ReplaceAll(exchangeOK, "channels:read", "chat:write"), "", "", Refused},
		{"exchange refuses", `{"ok":false,"error":"invalid_code"}`, "", "", Refused},
		{"workspace denies app", `{"ok":false,"error":"workspace_denied_app"}`, "", "", Refused},
		{"code expired", `{"ok":false,"error":"code_expired"}`, "", "", Expired},
		{"exchange outage", `{"ok":false,"error":"internal_error"}`, "", "", Retryable},
		{"exchange duplicate identity", strings.ReplaceAll(exchangeOK, `"id":"UDEMO"`, `"id":"UDEMO","id":"UOTHER"`), "", "", Retryable},
		{"wrong probed workspace", exchangeOK, strings.ReplaceAll(probeOK, "TDEMO", "TOTHER"), scopes, Refused},
		{"wrong probed user", exchangeOK, strings.ReplaceAll(probeOK, "UDEMO", "UOTHER"), scopes, Refused},
		{"unproven identity", exchangeOK, `{"ok":true,"team_id":"TDEMO"}`, scopes, Incomplete},
		{"bot probe", exchangeOK, `{"ok":true,"team_id":"TDEMO","user_id":"UDEMO","bot_id":"BDEMO"}`, scopes, Refused},
		{"missing observed scopes", strings.ReplaceAll(exchangeOK, "channels:read", scopes), probeOK, "", Incomplete},
		{"identity marker only", exchangeOK, probeOK, "identify", Incomplete},
		{"partial observed scopes", exchangeOK, probeOK, "channels:read", Incomplete},
		{"observed extra scope", exchangeOK, probeOK, scopes + ",chat:write", Refused},
		{"duplicate header extra scope", exchangeOK, probeOK, scopes, Refused},
		{"probe token expired", exchangeOK, `{"ok":false,"error":"token_expired"}`, "", Expired},
		{"probe revoked", exchangeOK, `{"ok":false,"error":"token_revoked"}`, "", Revoked},
		{"probe ambiguous authentication", exchangeOK, `{"ok":false,"error":"invalid_auth"}`, "", Retryable},
		{"probe garbled", exchangeOK, probeOK + `raw synthetic response`, scopes, Retryable},
		{"probe contradictory", exchangeOK, `{"ok":true,"error":"token_revoked","team_id":"TDEMO","user_id":"UDEMO"}`, scopes, Retryable},
	} {
		t.Run(tc.name, func(t *testing.T) {
			probes := 0
			m := manager(t, func(req *http.Request) (*http.Response, error) {
				switch req.URL.Path {
				case "/api/oauth.v2.access":
					return response(200, tc.exchange, "")
				case "/api/auth.test":
					probes++
					r, err := response(200, tc.probe, tc.header)
					if tc.name == "duplicate header extra scope" {
						r.Header.Add("X-OAuth-Scopes", "chat:write")
					}
					return r, err
				default:
					t.Error("unverified grant reached another Slack method")
					return nil, errors.New("unexpected request")
				}
			})
			pasted := paste(begin(t, m))
			outcome(t, m.Complete(t.Context(), binding, pasted), tc.want)
			outcome(t, m.Complete(t.Context(), binding, pasted), InvalidAttempt)
			outcome(t, m.Status(t.Context(), binding), Disconnected)
			outcome(t, m.Disconnect(t.Context(), binding), Disconnected)
			if (tc.probe == "" && probes != 0) || (tc.probe != "" && probes != 1) {
				t.Errorf("unexpected probe count: %d", probes)
			}
		})
	}
}

func TestRedirectsAndUncertainExchangesDoNotReplay(t *testing.T) {
	for _, phase := range []string{"exchange redirect", "probe redirect", "oversized exchange", "lost exchange response", "rate limited exchange"} {
		t.Run(phase, func(t *testing.T) {
			exchanges, probes := 0, 0
			m := manager(t, func(req *http.Request) (*http.Response, error) {
				switch req.URL.String() {
				case "https://slack.com/api/oauth.v2.access":
					exchanges++
					switch phase {
					case "probe redirect":
						return response(200, exchangeOK, "")
					case "oversized exchange":
						return response(200, exchangeOK+strings.Repeat(" ", 64<<10), "")
					case "lost exchange response":
						return nil, errors.New("upstream failure containing " + secret)
					case "rate limited exchange":
						return response(429, exchangeOK, "")
					}
				case "https://slack.com/api/auth.test":
					probes++
				default:
					t.Error("credential-bearing request followed a redirect")
					return nil, errors.New("unexpected request")
				}
				r, err := response(307, "", "")
				r.Header.Set("Location", "https://sub.slack.com/redirect")
				return r, err
			})
			pasted := paste(begin(t, m))
			outcome(t, m.Complete(t.Context(), binding, pasted), Retryable)
			outcome(t, m.Complete(t.Context(), binding, pasted), InvalidAttempt)
			outcome(t, m.Status(t.Context(), binding), Disconnected)
			if exchanges != 1 || (phase == "probe redirect") != (probes == 1) {
				t.Errorf("unexpected exchange/probe count: %d/%d", exchanges, probes)
			}
		})
	}
}

func TestUnconfirmedDisconnectPreservesCredentialForRetry(t *testing.T) {
	for _, tc := range []struct{ name, reply string }{
		{"lost response", ""},
		{"redirect", ""},
		{"success without revocation", `{"ok":true,"revoked":false}`},
		{"ambiguous invalid auth", `{"ok":false,"error":"invalid_auth"}`},
		{"missing credentials report", `{"ok":false,"error":"not_authed"}`},
		{"contradictory status", `{"ok":true,"error":"invalid_auth","revoked":true}`},
		{"duplicate status", `{"ok":false,"error":"invalid_auth","ok":true,"revoked":true}`},
		{"possible partial success", `{"ok":false,"error":"fatal_error"}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			revokes := 0
			m := manager(t, func(req *http.Request) (*http.Response, error) {
				switch req.URL.String() {
				case "https://slack.com/api/oauth.v2.access":
					return response(200, exchangeOK, "")
				case "https://slack.com/api/auth.test":
					return response(200, probeOK, scopes)
				case "https://slack.com/api/auth.revoke":
					checkRequest(t, req, http.MethodGet, "/api/auth.revoke", token)
					revokes++
					if revokes == 2 {
						return response(200, `{"ok":false,"error":"token_revoked"}`, "")
					}
					if tc.name == "lost response" {
						return nil, errors.New("lost response")
					}
					if tc.name == "redirect" {
						r, err := response(302, "", "")
						r.Header.Set("Location", "https://sub.slack.com/redirect")
						return r, err
					}
					return response(200, tc.reply, "")
				default:
					t.Error("unexpected Slack API target")
					return nil, errors.New("unexpected request")
				}
			})
			outcome(t, m.Complete(t.Context(), binding, paste(begin(t, m))), Connected)
			pending := begin(t, m)
			outcome(t, m.Disconnect(t.Context(), binding), Retryable)
			_, out := m.Begin(binding)
			outcome(t, out, Retryable)
			outcome(t, m.Complete(t.Context(), binding, paste(pending)), InvalidAttempt)
			outcome(t, m.Status(t.Context(), binding), Retryable)
			outcome(t, m.Disconnect(t.Context(), binding), Disconnected)
			outcome(t, m.Status(t.Context(), binding), Disconnected)
			if revokes != 2 {
				t.Errorf("unconfirmed revoke did not retry same token, count = %d", revokes)
			}
		})
	}
}

func TestCanceledCompletionDoesNotInstallGrant(t *testing.T) {
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	m := manager(t, func(req *http.Request) (*http.Response, error) {
		if req.URL.Path == "/api/oauth.v2.access" {
			return response(200, exchangeOK, "")
		}
		cancel()
		return response(200, probeOK, scopes)
	})
	pasted := paste(begin(t, m))
	outcome(t, m.Complete(ctx, binding, pasted), Retryable)
	outcome(t, m.Status(t.Context(), binding), Disconnected)
	outcome(t, m.Complete(t.Context(), binding, pasted), InvalidAttempt)
}

func TestConcurrentCompletionClaimsStateBeforeExchange(t *testing.T) {
	entered, release := make(chan struct{}), make(chan struct{})
	ctx := t.Context()
	m := manager(t, func(req *http.Request) (*http.Response, error) {
		if req.URL.Path == "/api/oauth.v2.access" {
			close(entered)
			select {
			case <-release:
			case <-req.Context().Done():
				return nil, req.Context().Err()
			}
			return response(200, exchangeOK, "")
		}
		return response(200, probeOK, scopes)
	})
	pasted := paste(begin(t, m))
	done := make(chan Outcome, 1)
	go func() { done <- m.Complete(ctx, binding, pasted) }()
	select {
	case <-entered:
	case got := <-done:
		t.Fatalf("complete did not reach exchange: %s", got)
	}
	outcome(t, m.Complete(ctx, binding, pasted), InvalidAttempt)
	outcome(t, m.Disconnect(ctx, binding), Retryable)
	outcome(t, m.Status(ctx, binding), Retryable)
	close(release)
	outcome(t, <-done, Connected)
	outcome(t, m.Status(ctx, binding), Connected)
}

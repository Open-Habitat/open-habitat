package gateway

import (
	"bytes"
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/secrets"
)

type statusBrokerFunc func(context.Context, BrokerRequest) (BrokerReply, error)

func (f statusBrokerFunc) Exchange(ctx context.Context, r BrokerRequest) (BrokerReply, error) {
	return f(ctx, r)
}

func TestPersonalSecretsStatusAuthorization(t *testing.T) {
	for _, tc := range []struct {
		name        string
		code, reads int
	}{
		{"ready", 200, 1}, {"no session", 401, 0}, {"wrong origin", 403, 0}, {"no csrf", 403, 0},
		{"foreign subject", 403, 0}, {"withdrawn", 403, 0}, {"withdrawn during read", 403, 1},
		{"rebound during read", 503, 1}, {"foreign selector", 400, 0}, {"body", 400, 0},
		{"wrong method", 405, 0}, {"opaque failure", 503, 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h, a, _, _, _ := fixture(t)
			flow, c := start(t, h)
			cookie := callback(h, flow, c).Result().Cookies()[1]
			csrf := extractCSRF(t, request(h, "GET", "/auth/session", cookie).Body.String())
			orig := a.broker
			reads := 0
			a.broker = statusBrokerFunc(func(ctx context.Context, r BrokerRequest) (BrokerReply, error) {
				if r.Operation != "authorize" || r.ID != "42" || r.Candidate != "" {
					t.Fatalf("unexpected broker operation: %#v", r)
				}
				if tc.name == "withdrawn" || (tc.name == "withdrawn during read" && reads > 0) {
					return BrokerReply{}, BrokerDenied
				}
				m, err := orig.Exchange(ctx, r)
				if tc.name == "foreign subject" {
					m.Route = &BrokerRoute{UID: 1002, Username: "bob", Socket: "/run/open-habitat/users/bob/daemon.sock"}
				}
				if tc.name == "rebound during read" && reads > 0 {
					m.Generation++
				}
				return m, err
			})
			const sentinel = "synthetic-provider-secret-not-for-output"
			var log bytes.Buffer
			a.log = slog.New(slog.NewJSONHandler(&log, nil))
			handler := a.secretsStatus(func(_ context.Context, person string, uid int) (secrets.ControlStatus, error) {
				reads++
				if person != "alice" || uid != 1001 {
					t.Fatalf("read targeted %q (%d)", person, uid)
				}
				if tc.name == "opaque failure" {
					return secrets.ControlStatus{}, errors.New(sentinel)
				}
				return secrets.ControlStatus{Version: 1, State: "ready"}, nil
			})
			// Exercise the same request diagnostics wrapper as the gateway mux.
			logged := diagnostic.Requests(a.log, diagnostic.RequestOptions{ID: func(*http.Request) string { return diagnostic.NewRequestID() }}, handler)
			path, method, origin, body := secrets.StatusPath, "POST", "https://host.test", ""
			switch tc.name {
			case "wrong origin":
				origin = "https://other.test"
			case "no csrf":
				csrf = ""
			case "foreign selector":
				path += "?person=bob&secret=" + sentinel
			case "body":
				body = sentinel
			case "wrong method":
				method = "GET"
			}
			r := httptest.NewRequest(method, "https://host.test"+path, strings.NewReader(body))
			if tc.name != "no session" {
				r.AddCookie(cookie)
			}
			r.Header.Set("Origin", origin)
			r.Header.Set("X-Agent-Host-CSRF", csrf)
			w := httptest.NewRecorder()
			logged.ServeHTTP(w, r)
			if w.Code != tc.code || reads != tc.reads {
				t.Fatalf("status=%d reads=%d; want %d/%d", w.Code, reads, tc.code, tc.reads)
			}
			if strings.Contains(w.Body.String()+log.String(), sentinel) || strings.Contains(w.Body.String()+log.String(), cookie.Value) {
				t.Fatal("credential in output")
			}
			if w.Code == 200 && w.Body.String() != "{\"schema_version\":1,\"state\":\"ready\"}\n" {
				t.Fatal("unexpected status payload")
			}
		})
	}
}

func TestSecretsStatusRoutesDefaultDeny(t *testing.T) {
	h, _, _, _, _ := fixture(t)
	if w := request(h, http.MethodPost, secrets.StatusPath); w.Code != 401 {
		t.Fatalf("status route anonymous: %d", w.Code)
	}
	for _, path := range []string{"/api/v1/server/secrets/status", "/api/v1/account/secrets/read", "/api/v1/account/secrets/write"} {
		if w := request(h, http.MethodPost, path); w.Code != http.StatusNotImplemented {
			t.Fatalf("unsupported route %s: %d", path, w.Code)
		}
	}
}

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

const companionConn = "person@example.test~00000000-0000-4000-8000-0000000000a1"

func TestMicrosoftCompanionAuthorizationAndBinding(t *testing.T) {
	signin := `{"connection":"` + companionConn + `","level":"full"}`
	for _, tc := range []struct {
		name        string
		path, body  string
		code, calls int
	}{
		{"status", "status", "", 200, 1},
		{"signin", "signin", signin, 200, 1},
		{"cancel", "cancel", "", 200, 1},
		{"disconnect", "disconnect", `{"connection":"` + companionConn + `"}`, 200, 1},
		{"busy signin", "signin", signin, 409, 1},
		{"signin without level", "signin", `{"connection":"` + companionConn + `"}`, 400, 0},
		{"disconnect with level", "disconnect", signin, 400, 0},
		{"signin extra field", "signin", `{"connection":"` + companionConn + `","level":"full","session":"x"}`, 400, 0},
		{"signin wrong type", "signin", signin, 415, 0},
		{"body on status", "status", `{"session":"x"}`, 400, 0},
		{"no session", "status", "", 401, 0},
		{"wrong origin", "disconnect", `{"connection":"` + companionConn + `"}`, 403, 0},
		{"no csrf", "signin", signin, 403, 0},
		{"withdrawn", "status", "", 403, 0},
		{"withdrawn during call", "status", "", 403, 1},
		{"rebound during call", "status", "", 503, 1},
		{"unknown operation", "token", "", 404, 0},
		{"session-end from browser", "session-end", "", 404, 0},
		{"query", "status?person=bob", "", 400, 0},
		{"wrong method", "status", "", 405, 0},
		{"opaque failure", "status", "", 503, 1},
		{"expired code", "status", "", 200, 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h, a, _, _, _ := fixture(t)
			flow, c := start(t, h)
			cookie := callback(h, flow, c).Result().Cookies()[1]
			csrf := extractCSRF(t, request(h, "GET", "/auth/session", cookie).Body.String())
			orig := a.broker
			calls := 0
			a.broker = statusBrokerFunc(func(ctx context.Context, r BrokerRequest) (BrokerReply, error) {
				if tc.name == "withdrawn" || tc.name == "withdrawn during call" && calls > 0 {
					return BrokerReply{}, BrokerDenied
				}
				m, err := orig.Exchange(ctx, r)
				if tc.name == "rebound during call" && calls > 0 {
					m.Generation++
				}
				return m, err
			})
			const sentinel = "synthetic-native-error-not-for-output"
			var log bytes.Buffer
			a.log = slog.New(slog.NewJSONHandler(&log, nil))
			var got secrets.MicrosoftCall
			handler := a.microsoftCompanion(func(_ context.Context, person string, uid int, c secrets.MicrosoftCall) (secrets.MicrosoftControlReply, error) {
				calls++
				got = c
				if person != "alice" || uid != 1001 {
					t.Fatalf("call targeted %q (%d)", person, uid)
				}
				switch tc.name {
				case "opaque failure":
					return secrets.MicrosoftControlReply{}, errors.New(sentinel)
				case "busy signin":
					return secrets.MicrosoftControlReply{}, secrets.ErrMicrosoftRefused
				}
				expires := time.Now().Add(90*time.Second + 500*time.Millisecond)
				if tc.name == "expired code" {
					expires = time.Now().Add(-time.Second)
				}
				return secrets.MicrosoftControlReply{Version: 1, Connections: []secrets.MicrosoftConnectionView{{Name: companionConn, Level: "full", State: "ready"}}, SignIn: &secrets.MicrosoftSignInView{State: secrets.SignInWaiting, Connection: companionConn, Level: "full", UserCode: "ABCD-EFGH", URI: "https://microsoft.com/devicelogin", ExpiresAt: &expires}}, nil
			})
			method, origin := "POST", "https://host.test"
			switch tc.name {
			case "wrong origin":
				origin = "https://other.test"
			case "no csrf":
				csrf = ""
			case "wrong method":
				method = "GET"
			}
			r := httptest.NewRequest(method, "https://host.test"+microsoftCompanionPrefix+tc.path, strings.NewReader(tc.body))
			if tc.body == "" {
				r.ContentLength = 0
			} else if tc.name != "signin wrong type" {
				r.Header.Set("Content-Type", "application/json")
			}
			if tc.name != "no session" {
				r.AddCookie(cookie)
			}
			r.Header.Set("Origin", origin)
			r.Header.Set("X-Agent-Host-CSRF", csrf)
			w := httptest.NewRecorder()
			handler.ServeHTTP(w, r)
			if w.Code != tc.code || calls != tc.calls {
				t.Fatalf("status=%d calls=%d; want %d/%d: %s", w.Code, calls, tc.code, tc.calls, w.Body.String())
			}
			if strings.Contains(w.Body.String()+log.String(), sentinel) || strings.Contains(w.Body.String()+log.String(), cookie.Value) {
				t.Fatal("native error or cookie in output")
			}
			if calls > 0 {
				if len(got.Session) != 64 || strings.Contains(got.Session, cookie.Value) || got.Session == csrf || got.Session == messagingSession(session{}) {
					t.Fatal("session binding", got.Session)
				}
				if got.Operation != strings.SplitN(tc.path, "?", 2)[0] {
					t.Fatal("operation", got.Operation)
				}
				if tc.name == "signin" && (got.Connection != companionConn || got.Level != "full") {
					t.Fatalf("signin call %+v", got)
				}
			}
			if w.Code != 200 {
				return
			}
			if w.Header().Get("Cache-Control") != "no-store" {
				t.Fatal("cacheable")
			}
			var reply struct {
				Version     int `json:"schema_version"`
				Connections []map[string]any
				SignIn      map[string]any `json:"sign_in"`
			}
			if json.Unmarshal(w.Body.Bytes(), &reply) != nil || reply.Version != 1 || len(reply.Connections) != 1 {
				t.Fatal("reply", w.Body.String())
			}
			if tc.name == "expired code" {
				if reply.SignIn["state"] != "failed" || reply.SignIn["reason"] != "expired" || reply.SignIn["user_code"] != nil {
					t.Fatal("expired code shown", w.Body.String())
				}
				return
			}
			if reply.SignIn["user_code"] != "ABCD-EFGH" || reply.SignIn["expires_in"] != float64(91) {
				t.Fatal("sign-in view", w.Body.String())
			}
		})
	}
}

func TestMicrosoftCompanionSessionBinding(t *testing.T) {
	a, b := session{id: "one"}, session{id: "two"}
	if microsoftCompanionSession(a) == microsoftCompanionSession(b) || microsoftCompanionSession(a) == messagingSession(a) || microsoftCompanionSession(a) != microsoftCompanionSession(session{id: "one"}) {
		t.Fatal("binding does not name exactly one session for this route")
	}
}

// activate asks the broker to start the session's own person's use socket,
// naming nothing from the request, and answers with the companion's status;
// a broker refusal reaches no companion and says nothing more.
func TestMicrosoftCompanionActivateStartsOnlyTheSessionsUseSocket(t *testing.T) {
	for _, tc := range []struct {
		name        string
		body        string
		refuse      bool
		code, calls int
	}{
		{"started", "", false, 200, 1},
		{"refused", "", true, 503, 0},
		{"with a body", `{"connection":"` + companionConn + `"}`, false, 400, 0},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h, a, _, _, _ := fixture(t)
			flow, c := start(t, h)
			cookie := callback(h, flow, c).Result().Cookies()[1]
			csrf := extractCSRF(t, request(h, "GET", "/auth/session", cookie).Body.String())
			orig := a.broker
			var ops []string
			a.broker = statusBrokerFunc(func(ctx context.Context, r BrokerRequest) (BrokerReply, error) {
				ops = append(ops, r.Operation+" "+r.ID)
				if r.Operation == "companion_use" && tc.refuse {
					return BrokerReply{}, errors.New("synthetic broker refusal")
				}
				return orig.Exchange(ctx, r)
			})
			calls := 0
			handler := a.microsoftCompanion(func(_ context.Context, person string, uid int, c secrets.MicrosoftCall) (secrets.MicrosoftControlReply, error) {
				calls++
				if person != "alice" || c.Operation != "status" {
					t.Fatalf("call %q %+v", person, c)
				}
				return secrets.MicrosoftControlReply{Version: 1, Connections: []secrets.MicrosoftConnectionView{{Name: companionConn, Level: "full", State: "ready"}}}, nil
			})
			r := httptest.NewRequest("POST", "https://host.test"+microsoftCompanionPrefix+"activate", strings.NewReader(tc.body))
			if tc.body == "" {
				r.ContentLength = 0
			} else {
				r.Header.Set("Content-Type", "application/json")
			}
			r.AddCookie(cookie)
			r.Header.Set("Origin", "https://host.test")
			r.Header.Set("X-Agent-Host-CSRF", csrf)
			w := httptest.NewRecorder()
			handler.ServeHTTP(w, r)
			if w.Code != tc.code || calls != tc.calls {
				t.Fatalf("status=%d calls=%d: %s", w.Code, calls, w.Body.String())
			}
			if strings.Contains(w.Body.String(), "synthetic") {
				t.Fatal("broker text in reply")
			}
			if tc.code == 200 {
				want := "authorize 42|companion_use 42|authorize 42"
				if strings.Join(ops, "|") != want {
					t.Fatalf("broker saw %q", ops)
				}
			}
			if tc.body != "" && len(ops) != 0 {
				t.Fatal("a refused request reached the broker", ops)
			}
		})
	}
}

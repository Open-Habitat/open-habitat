package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

// approvalSession signs alice in and returns a request builder with her
// cookie, app Origin and CSRF, and the Auth under test.
func approvalSession(t *testing.T) (*Auth, func(path, body string) *http.Request) {
	h, a, _, _, _ := fixture(t)
	flow, c := start(t, h)
	cookie := callback(h, flow, c).Result().Cookies()[1]
	csrf := extractCSRF(t, request(h, "GET", "/auth/session", cookie).Body.String())
	return a, func(path, body string) *http.Request {
		r := httptest.NewRequest(http.MethodPost, "https://host.test"+path, strings.NewReader(body))
		r.AddCookie(cookie)
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("X-Agent-Host-CSRF", csrf)
		if body != "" {
			r.Header.Set("Content-Type", "application/json")
		}
		return r
	}
}

func TestMicrosoftApprovalsListTheSessionsOwnCompanion(t *testing.T) {
	// Nested duplicate keys are carried verbatim: the person sees the bytes
	// the call would send, not a re-parsed object that hides one of them.
	params := `{"body":{"Message":{"subject":"a","subject":"b"}}}`
	pending := []secrets.MicrosoftPending{{ID: "id1", Account: "person@example.org", Generation: "g1", Conversation: "pi:c1", Area: "mail", Tool: "send-mail", Params: json.RawMessage(params), Digest: "d1", Expires: time.Date(2026, 1, 1, 0, 5, 0, 0, time.UTC)}}
	for _, tc := range []struct {
		name        string
		code, reads int
	}{
		{"listed", 200, 1}, {"no csrf", 403, 0}, {"wrong origin", 403, 0}, {"query", 400, 0}, {"body", 400, 0},
		{"wrong method", 405, 0}, {"withdrawn", 403, 0}, {"withdrawn during read", 403, 1},
		{"rebound during read", 503, 1}, {"companion down", 503, 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a, req := approvalSession(t)
			orig := a.broker
			reads := 0
			a.broker = statusBrokerFunc(func(ctx context.Context, r BrokerRequest) (BrokerReply, error) {
				if tc.name == "withdrawn" || tc.name == "withdrawn during read" && reads > 0 {
					return BrokerReply{}, BrokerDenied
				}
				m, err := orig.Exchange(ctx, r)
				if tc.name == "rebound during read" && reads > 0 {
					m.Generation++
				}
				return m, err
			})
			handler := a.microsoftApprovals(func(_ context.Context, person string, uid int) ([]secrets.MicrosoftPending, error) {
				reads++
				if person != "alice" || uid != 1001 {
					t.Fatalf("read targeted %q (%d)", person, uid)
				}
				if tc.name == "companion down" {
					return nil, errors.New("synthetic")
				}
				return pending, nil
			})
			path, body := microsoftApprovalsPath, ""
			switch tc.name {
			case "query":
				path += "?person=bob"
			case "body":
				body = "{}"
			}
			r := req(path, body)
			switch tc.name {
			case "no csrf":
				r.Header.Del("X-Agent-Host-CSRF")
			case "wrong origin":
				r.Header.Set("Origin", "https://other.test")
			case "wrong method":
				r.Method = http.MethodGet
			}
			w := httptest.NewRecorder()
			handler.ServeHTTP(w, r)
			if w.Code != tc.code || reads != tc.reads {
				t.Fatalf("status=%d reads=%d; want %d/%d: %s", w.Code, reads, tc.code, tc.reads, w.Body)
			}
			if w.Code != 200 {
				return
			}
			var got struct {
				Version   int                 `json:"schema_version"`
				Approvals []microsoftApproval `json:"approvals"`
			}
			if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil || got.Version != 1 || len(got.Approvals) != 1 {
				t.Fatalf("listing %s (%v)", w.Body, err)
			}
			want := microsoftApproval{ID: "id1", Conversation: "pi:c1", Account: "person@example.org", Area: "mail", Tool: "send-mail", Params: params, Digest: "d1", Generation: "g1", Expires: "2026-01-01T00:05:00Z"}
			if got.Approvals[0] != want {
				t.Fatalf("approval %+v, want %+v", got.Approvals[0], want)
			}
		})
	}
}

func TestMicrosoftDecideForwardsOnlyTheShownCall(t *testing.T) {
	allow := `{"id":"id1","digest":"d1","generation":"g1","conversation":"pi:c1","decision":"allow"}`
	for _, tc := range []struct {
		name, body string
		reply      error
		code       int
		outcome    string
		decided    bool
	}{
		{"approved", allow, nil, 200, "decided", true},
		{"denied", strings.Replace(allow, `"allow"`, `"deny"`, 1), nil, 200, "decided", true},
		{"expired", allow, secrets.ErrDecisionExpired, 200, "expired", true},
		{"replayed or mismatched", allow, secrets.ErrDecisionRefused, 200, "refused", true},
		{"companion down", allow, errors.New("synthetic"), 503, "", true},
		{"unknown field", strings.Replace(allow, `"decision"`, `"person":"bob","decision"`, 1), nil, 400, "", false},
		{"no digest", strings.Replace(allow, `"digest":"d1",`, "", 1), nil, 400, "", false},
		{"other answer", strings.Replace(allow, `"allow"`, `"always"`, 1), nil, 400, "", false},
		{"two objects", allow + allow, nil, 400, "", false},
		{"long id", strings.Replace(allow, `"id1"`, `"`+strings.Repeat("x", 65)+`"`, 1), nil, 400, "", false},
		{"no csrf", allow, nil, 403, "", false},
		{"withdrawn", allow, nil, 403, "", false},
		{"form", allow, nil, 415, "", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a, req := approvalSession(t)
			if tc.name == "withdrawn" {
				a.broker = statusBrokerFunc(func(context.Context, BrokerRequest) (BrokerReply, error) { return BrokerReply{}, BrokerDenied })
			}
			decided := false
			handler := a.microsoftDecide(func(_ context.Context, person string, uid int, d secrets.MicrosoftDecision) error {
				decided = true
				want := secrets.MicrosoftDecision{ID: "id1", Digest: "d1", Generation: "g1", Conversation: "pi:c1", Approve: tc.name != "denied"}
				if person != "alice" || uid != 1001 || d != want {
					t.Fatalf("decision for %q (%d): %+v", person, uid, d)
				}
				return tc.reply
			})
			r := req(microsoftDecidePath, tc.body)
			switch tc.name {
			case "no csrf":
				r.Header.Del("X-Agent-Host-CSRF")
			case "form":
				r.Header.Set("Content-Type", "application/x-www-form-urlencoded")
			}
			w := httptest.NewRecorder()
			handler.ServeHTTP(w, r)
			if w.Code != tc.code || decided != tc.decided {
				t.Fatalf("status=%d decided=%v; want %d/%v: %s", w.Code, decided, tc.code, tc.decided, w.Body)
			}
			if tc.outcome != "" && w.Body.String() != `{"outcome":"`+tc.outcome+`","schema_version":1}`+"\n" {
				t.Fatalf("reply %s", w.Body)
			}
		})
	}
}

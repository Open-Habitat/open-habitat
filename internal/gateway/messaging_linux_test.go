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

func TestMessagingSettingsAuthorizationAndBinding(t *testing.T) {
	for _, tc := range []struct {
		name        string
		path, body  string
		code, calls int
	}{
		{"status", "signal/status", "", 200, 1},
		{"pairing", "signal/pairing", "", 200, 1},
		{"pairing without csrf", "signal/pairing", "", 403, 0},
		{"link", "whatsapp/link", "", 200, 1},
		{"select", "signal/select", `{"generation":"0123456789abcdef0123456789abcdef","chats":["00000000000000000000000000000001"]}`, 200, 1},
		{"stale select", "signal/select", `{"generation":"0123456789abcdef0123456789abcdef","chats":[]}`, 409, 1},
		{"no session", "signal/status", "", 401, 0},
		{"wrong origin", "signal/disconnect", "", 403, 0},
		{"no csrf", "signal/cancel", "", 403, 0},
		{"withdrawn", "signal/status", "", 403, 0},
		{"withdrawn during call", "signal/status", "", 403, 1},
		{"rebound during call", "signal/status", "", 503, 1},
		{"unknown app", "telegram/status", "", 404, 0},
		{"raw operation", "signal/rpc", "", 404, 0},
		{"query", "signal/status?person=bob", "", 400, 0},
		{"body on status", "signal/status", `{"session":"x"}`, 400, 0},
		{"select extra field", "signal/select", `{"generation":"0123456789abcdef0123456789abcdef","chats":[],"session":"x"}`, 400, 0},
		{"select missing chats", "signal/select", `{"generation":"0123456789abcdef0123456789abcdef"}`, 400, 0},
		{"wrong method", "signal/status", "", 405, 0},
		{"opaque failure", "signal/status", "", 503, 1},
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
			const chatName = "Example Private Name"
			var log bytes.Buffer
			a.log = slog.New(slog.NewJSONHandler(&log, nil))
			var got secrets.MessagingCall
			handler := a.messagingSettings(func(_ context.Context, person string, uid int, c secrets.MessagingCall) (secrets.MessagingControlReply, error) {
				calls++
				got = c
				if person != "alice" || uid != 1001 {
					t.Fatalf("call targeted %q (%d)", person, uid)
				}
				switch tc.name {
				case "opaque failure":
					return secrets.MessagingControlReply{}, errors.New(sentinel)
				case "stale select":
					return secrets.MessagingControlReply{}, secrets.ErrMessagingRefused
				case "status", "withdrawn during call", "rebound during call":
					return secrets.MessagingControlReply{Version: 1, App: c.App, State: secrets.MessagingEmpty,
						Generation: "0123456789abcdef0123456789abcdef",
						Chats:      []secrets.SettingsChat{{ID: "00000000000000000000000000000001", Label: chatName, LastActivity: 1767268800000}},
					}, nil
				}
				expires := time.Now().Add(90*time.Second + 500*time.Millisecond)
				return secrets.MessagingControlReply{Version: 1, App: c.App, State: secrets.MessagingLinking, Pairing: "sgnl://linkdevice?fixture", ExpiresAt: &expires, Chats: []secrets.SettingsChat{}}, nil
			})
			method, origin := "POST", "https://host.test"
			switch tc.name {
			case "wrong origin":
				origin = "https://other.test"
			case "no csrf", "pairing without csrf":
				csrf = ""
			case "wrong method":
				method = "GET"
			}
			r := httptest.NewRequest(method, "https://host.test"+messagingPrefix+tc.path, strings.NewReader(tc.body))
			if tc.body == "" {
				r.ContentLength = 0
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
			if strings.Contains(log.String(), chatName) || tc.name != "status" && strings.Contains(w.Body.String(), chatName) {
				t.Fatal("chat name left the authorized Settings response")
			}
			if calls > 0 {
				// The companion sees a fixed-size binding, never the cookie,
				// CSRF token or a value it could present elsewhere.
				if len(got.Session) != 64 || strings.Contains(got.Session, cookie.Value) || got.Session == csrf {
					t.Fatal("session binding", got.Session)
				}
			}
			if w.Code == 200 {
				if w.Header().Get("Cache-Control") != "no-store" {
					t.Fatal("pairing response is cacheable")
				}
				if tc.name == "status" {
					var reply messagingSettingsReply
					if json.Unmarshal(w.Body.Bytes(), &reply) != nil || reply.SchemaVersion != 1 || reply.State != secrets.MessagingEmpty ||
						len(reply.Chats) != 1 || reply.Chats[0].Label != chatName || reply.Chats[0].LastActivity != 1767268800000 {
						t.Fatal("Settings did not receive the chat metadata")
					}
					return
				}
				var reply map[string]any
				if json.Unmarshal(w.Body.Bytes(), &reply) != nil || reply["schema_version"] != float64(1) || reply["state"] != "linking" {
					t.Fatal("reply", w.Body.String())
				}
				pairing, _ := reply["pairing"].(map[string]any)
				if tc.name == "link" || tc.name == "pairing" {
					if pairing["uri"] != "sgnl://linkdevice?fixture" || pairing["expires_in"] != float64(91) {
						t.Fatal("missing pairing material")
					}
				} else if _, present := reply["pairing"]; present {
					t.Fatal("ordinary response contained pairing material")
				}
			}
		})
	}
}

func TestMessagingStatusCannotOccupyWithdrawalSlots(t *testing.T) {
	h, a, _, _, _ := fixture(t)
	flow, c := start(t, h)
	cookie := callback(h, flow, c).Result().Cookies()[1]
	csrf := extractCSRF(t, request(h, "GET", "/auth/session", cookie).Body.String())
	statusStarted := make(chan struct{}, 2)
	release := make(chan struct{})
	handler := a.messagingSettings(func(ctx context.Context, _ string, _ int, c secrets.MessagingCall) (secrets.MessagingControlReply, error) {
		if c.Operation == "status" {
			statusStarted <- struct{}{}
			select {
			case <-release:
			case <-ctx.Done():
				return secrets.MessagingControlReply{}, ctx.Err()
			}
		}
		return secrets.MessagingControlReply{Version: 1, App: c.App, State: secrets.MessagingUnlinked, Chats: []secrets.SettingsChat{}}, nil
	})
	call := func(op string) int {
		r := httptest.NewRequest("POST", "https://host.test"+messagingPrefix+"signal/"+op, nil)
		r.AddCookie(cookie)
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("X-Agent-Host-CSRF", csrf)
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w.Code
	}
	done := make(chan int, 2)
	for range 2 {
		go func() { done <- call("status") }()
	}
	defer func() {
		close(release)
		for range 2 {
			<-done
		}
	}()
	for range 2 {
		select {
		case <-statusStarted:
		case <-time.After(2 * time.Second):
			t.Fatal("status requests did not reach the companion")
		}
	}
	if got := call("disconnect"); got != 200 {
		t.Fatalf("disconnect blocked by open status requests: %d", got)
	}
}

func TestMessagingSessionBindingIsPerSession(t *testing.T) {
	a := session{id: "one"}
	b := session{id: "two"}
	if messagingSession(a) == messagingSession(b) || messagingSession(a) != messagingSession(session{id: "one"}) {
		t.Fatal("binding does not name exactly one session")
	}
}

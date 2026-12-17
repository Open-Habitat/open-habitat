package gateway

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type checkBrokerFunc func(context.Context, BrokerRequest) (BrokerReply, error)

func (f checkBrokerFunc) Exchange(ctx context.Context, req BrokerRequest) (BrokerReply, error) {
	return f(ctx, req)
}

type admissionRefreshFunc func(context.Context, string) error

func (f admissionRefreshFunc) RefreshAdmission(ctx context.Context, subject string) error {
	return f(ctx, subject)
}

func admissionTestLogin(t *testing.T, h http.Handler) *http.Cookie {
	t.Helper()
	state, flow := start(t, h)
	w := callback(h, state, flow)
	if w.Code != http.StatusSeeOther {
		t.Fatalf("login returned %d", w.Code)
	}
	return w.Result().Cookies()[1]
}

func TestAdmissionRecheckEndsRecordedDenialAndLiveRelays(t *testing.T) {
	var logs bytes.Buffer
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	cfg := OAuthConfig{ClientID: "fixture", ClientSecret: "fixture", Origin: "https://host.test", CallbackURL: "https://host.test/auth/github/callback"}
	provider := &fakeProvider{id: "42", login: "alice", token: "token"}
	broker := newFakeBroker()
	opts := AuthOptions{Provider: provider, Sink: &fakeSink{}, Broker: broker, SessionFile: filepath.Join(t.TempDir(), "sessions.json"), Now: func() time.Time { return now }, Log: CallbackLogger(&logs)}
	makeAuth := func() (*Auth, http.Handler) {
		t.Helper()
		a, err := NewAuth(cfg, opts)
		if err != nil {
			t.Fatal(err)
		}
		return a, NewWithAuth("", a)
	}
	a, h := makeAuth()
	first, second := admissionTestLogin(t, h), admissionTestLogin(t, h)
	provider.id, provider.login = "43", "bob"
	other := admissionTestLogin(t, h)
	r := httptest.NewRequest("GET", "https://host.test/auth/session", nil)
	r.AddCookie(first)
	s, ok := a.authenticated(r)
	if !ok {
		t.Fatal("first session unavailable before check")
	}
	live, release, ok := a.liveRequest(r, s)
	if !ok {
		t.Fatal("could not register relay")
	}
	defer release()

	calls := map[string]int{}
	a.broker = checkBrokerFunc(func(ctx context.Context, req BrokerRequest) (BrokerReply, error) {
		calls[req.ID]++
		if req.Operation != "session_recheck" {
			t.Fatalf("background check used broker write %s", req.Operation)
		}
		if req.ID == "42" {
			return BrokerReply{}, BrokerDenied
		}
		return broker.Exchange(ctx, req)
	})
	a.mu.Lock()
	now = now.Add(admissionRecheckInterval)
	a.mu.Unlock()
	a.recheckAdmission(context.Background(), func() bool { return true })
	if calls["42"] != 1 || calls["43"] != 1 || provider.calls != 3 {
		t.Fatalf("expected one broker check per subject and no new login: %v", calls)
	}
	if live.Err() == nil {
		t.Fatal("relay survived session removal")
	}
	_, restarted := makeAuth()
	for _, handler := range []http.Handler{h, restarted} {
		for _, c := range []*http.Cookie{first, second} {
			if request(handler, "GET", "/auth/session", c).Code != 401 {
				t.Fatal("denied session survived the check")
			}
		}
		if request(handler, "GET", "/auth/session", other).Code != 200 {
			t.Fatal("unrelated session did not survive the check")
		}
	}
	if !strings.Contains(logs.String(), `"sessions_removed":2`) {
		t.Fatal("missing removal summary")
	}
}

func TestAdmissionRecheckPreservesSessionsOnUnavailableEvidence(t *testing.T) {
	for _, tc := range []struct {
		name            string
		providerFailure bool
		brokerError     error
		want            admissionSweep
	}{
		{"external provider outage", true, nil, sweepDegraded},
		{"broker outage", false, BrokerStateUnavailable, sweepDegraded},
		{"broker route drift", false, BrokerDrift, sweepDegraded},
		{"unconfirmed record", false, BrokerUnconfirmed, sweepComplete},
		{"missing route", false, nil, sweepDegraded},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h, a, _, _, _ := fixture(t)
			cookie := admissionTestLogin(t, h)
			var logs bytes.Buffer
			a.log = CallbackLogger(&logs)
			a.rechecker = admissionRefreshFunc(func(_ context.Context, subject string) error {
				if subject != "42" {
					t.Fatal("wrong canonical subject")
				}
				if tc.providerFailure {
					return errors.New("synthetic provider detail")
				}
				return nil
			})
			broker := a.broker
			a.broker = checkBrokerFunc(func(ctx context.Context, req BrokerRequest) (BrokerReply, error) {
				if tc.providerFailure {
					// The unavailable source made no observation; keep the
					// existing admission instead of recording a denial.
					return broker.Exchange(ctx, req)
				}
				return BrokerReply{}, tc.brokerError
			})
			if got := a.recheckAdmission(context.Background(), func() bool { return true }); got != tc.want {
				t.Fatalf("sweep result: got %d, want %d", got, tc.want)
			}
			if request(h, "GET", "/auth/session", cookie).Code != 200 || !strings.Contains(logs.String(), `"outcome":"degraded"`) || strings.Contains(logs.String(), "synthetic provider detail") {
				t.Fatal("outage did not preserve the session and log a bounded diagnostic")
			}
		})
	}
}

func TestAdmissionRecheckUsesRecordedBindingEvenWhenRefreshFails(t *testing.T) {
	h, a, _, _, _ := fixture(t)
	a.log = CallbackLogger(io.Discard)
	cookie := admissionTestLogin(t, h)
	broker := a.broker.(*fakeBroker)
	route := broker.routes["42"]
	route.UID++
	broker.routes["42"] = route
	a.rechecker = admissionRefreshFunc(func(context.Context, string) error { return errors.New("synthetic outage") })
	if got := a.recheckAdmission(context.Background(), func() bool { return true }); got != sweepDegraded {
		t.Fatal("external outage was not reported for retry")
	}
	if request(h, "GET", "/auth/session", cookie).Code != 401 {
		t.Fatal("session routed to a superseded binding")
	}
}

func TestAdmissionRecheckDoesNotApplyAnswerAcrossMaintenanceOrToFreshLogin(t *testing.T) {
	for _, closes := range []bool{false, true} {
		h, a, _, _, _ := fixture(t)
		a.log = CallbackLogger(io.Discard)
		old := admissionTestLogin(t, h)
		var fresh *http.Cookie
		original := a.broker
		open := true
		a.broker = checkBrokerFunc(func(_ context.Context, _ BrokerRequest) (BrokerReply, error) {
			a.broker = original
			fresh = admissionTestLogin(t, h)
			open = !closes
			return BrokerReply{}, BrokerDenied
		})
		completed := a.recheckAdmission(context.Background(), func() bool { return open }) == sweepComplete
		wantOld := http.StatusUnauthorized
		if closes {
			wantOld = http.StatusOK
		}
		if completed == closes || request(h, "GET", "/auth/session", old).Code != wantOld || request(h, "GET", "/auth/session", fresh).Code != 200 {
			t.Fatalf("unexpected result with fence closed=%t", closes)
		}
	}
}

func TestAdmissionRecheckRetriesUncommittedDeletion(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("requires an unprivileged user to refuse a session-store write")
	}
	h, a, _, _, _ := fixture(t)
	dir := t.TempDir()
	a.sessionFile = filepath.Join(dir, "sessions.json")
	cookie := admissionTestLogin(t, h)
	var logs bytes.Buffer
	a.log = CallbackLogger(&logs)
	a.broker = checkBrokerFunc(func(context.Context, BrokerRequest) (BrokerReply, error) {
		return BrokerReply{}, BrokerDenied
	})
	if err := os.Chmod(dir, 0500); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chmod(dir, 0700) })
	open := func() bool { return true }
	if a.recheckAdmission(context.Background(), open) != sweepDeferred || !strings.Contains(logs.String(), `"store_failures":1`) {
		t.Fatal("an unapplied denial was counted as a complete sweep")
	}
	if err := os.Chmod(dir, 0700); err != nil {
		t.Fatal(err)
	}
	if a.recheckAdmission(context.Background(), open) != sweepComplete || request(h, "GET", "/auth/session", cookie).Code != 401 {
		t.Fatal("the next check did not durably apply the denial")
	}
}

func TestAdmissionRecheckRunnerChecksAtStartupAndLogsUnsupported(t *testing.T) {
	h, a, _, _, _ := fixture(t)
	cookie := admissionTestLogin(t, h)
	var logs bytes.Buffer
	a.log = CallbackLogger(&logs)
	ctx, cancel := context.WithCancel(context.Background())
	a.broker = checkBrokerFunc(func(_ context.Context, _ BrokerRequest) (BrokerReply, error) {
		cancel()
		return BrokerReply{}, BrokerDenied
	})
	a.RunAdmissionRechecks(ctx, func() bool { return true })
	if request(h, "GET", "/auth/session", cookie).Code != 200 || !strings.Contains(logs.String(), `"outcome":"unsupported"`) {
		t.Fatal("runner did not respect shutdown or report the missing external source")
	}
}

package gateway

import (
	"bytes"
	"context"
	"errors"
	"log/slog"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

const protectedTestKey = "BSAprotected0000000000000Ab12"

// egressStub is a synthetic companion route and daemon sentinel step that
// records what reached them.
type egressStub struct {
	mu        sync.Mutex
	calls     []string
	keys      []string
	sentinels []bool
	state     secrets.EgressState
	fail      error
	daemon    error
}

func (e *egressStub) install(t *testing.T, a *Auth) {
	a.egressFixture = func(_ context.Context, person string, uid int, route, op, key string) (secrets.EgressState, error) {
		if person != "alice" || uid != 1001 || route != "brave-search" {
			t.Errorf("egress call for %q (%d) %q", person, uid, route)
		}
		e.mu.Lock()
		defer e.mu.Unlock()
		e.calls = append(e.calls, op)
		e.keys = append(e.keys, key)
		if e.fail != nil {
			return "", e.fail
		}
		switch op {
		case "key":
			e.state = secrets.EgressReady
		case "disconnect":
			e.state = secrets.EgressAbsent
		}
		if e.state == "" {
			return secrets.EgressAbsent, nil
		}
		return e.state, nil
	}
	a.sentinelSeam = func(_ context.Context, m Identity, on bool) error {
		if m.Username != "alice" {
			t.Errorf("sentinel for %q", m.Username)
		}
		e.mu.Lock()
		defer e.mu.Unlock()
		e.sentinels = append(e.sentinels, on)
		return e.daemon
	}
}

func TestWebSearchProtectedSettings(t *testing.T) {
	for _, tc := range []struct {
		name, path, body string
		code             int
		calls            string
		sentinels        string
	}{
		{"status", "status", "", 200, "status", ""},
		{"key", "key", `{"key":"` + protectedTestKey + `"}`, 200, "key", "true"},
		{"disconnect", "disconnect", "", 200, "disconnect", "false"},
		{"key without body", "key", "", 415, "", ""},
		{"key bad shape", "key", `{"key":"$BRAVE_API_KEY"}`, 400, "", ""},
		{"key extra field", "key", `{"key":"` + protectedTestKey + `","person":"bob"}`, 400, "", ""},
		{"key sent as form", "key", `{"key":"` + protectedTestKey + `"}`, 415, "", ""},
		{"body on status", "status", `{"key":"x"}`, 400, "", ""},
		{"no session", "status", "", 401, "", ""},
		{"wrong origin", "key", `{"key":"` + protectedTestKey + `"}`, 403, "", ""},
		{"no csrf", "disconnect", "", 403, "", ""},
		{"withdrawn", "status", "", 403, "", ""},
		{"unknown operation", "read", "", 404, "", ""},
		{"query", "status?person=bob", "", 400, "", ""},
		{"wrong method", "status", "", 405, "", ""},
		// The sentinel goes in first and stays when the companion fails, and
		// a key never reaches the companion while the home is unprotected.
		{"companion failure", "key", `{"key":"` + protectedTestKey + `"}`, 503, "key", "true"},
		{"daemon failure", "key", `{"key":"` + protectedTestKey + `"}`, 503, "", "true"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h, a, _, _, _ := fixture(t)
			flow, c := start(t, h)
			cookie := callback(h, flow, c).Result().Cookies()[1]
			csrf := extractCSRF(t, request(h, "GET", "/auth/session", cookie).Body.String())
			if tc.name == "withdrawn" {
				a.broker = statusBrokerFunc(func(context.Context, BrokerRequest) (BrokerReply, error) { return BrokerReply{}, BrokerDenied })
			}
			var log bytes.Buffer
			a.log = slog.New(slog.NewJSONHandler(&log, nil))
			stub := &egressStub{}
			switch tc.name {
			case "companion failure":
				stub.fail = errors.New("synthetic-native-error-not-for-output")
			case "daemon failure":
				stub.daemon = errors.New("synthetic-daemon-error")
			}
			stub.install(t, a)
			method, origin := "POST", "https://host.test"
			switch tc.name {
			case "wrong origin":
				origin = "https://other.test"
			case "no csrf":
				csrf = ""
			case "wrong method":
				method = "GET"
			}
			r := httptest.NewRequest(method, "https://host.test"+webSearchProtectedPrefix+tc.path, strings.NewReader(tc.body))
			if tc.body == "" {
				r.ContentLength = 0
			} else if tc.name != "key sent as form" {
				r.Header.Set("Content-Type", "application/json")
			}
			if tc.name != "no session" {
				r.AddCookie(cookie)
			}
			r.Header.Set("Origin", origin)
			r.Header.Set("X-Agent-Host-CSRF", csrf)
			w := httptest.NewRecorder()
			a.webSearchProtected().ServeHTTP(w, r)
			sentinels := []string{}
			for _, on := range stub.sentinels {
				if on {
					sentinels = append(sentinels, "true")
				} else {
					sentinels = append(sentinels, "false")
				}
			}
			if w.Code != tc.code || strings.Join(stub.calls, ",") != tc.calls || strings.Join(sentinels, ",") != tc.sentinels {
				t.Fatalf("status=%d calls=%v sentinels=%v; want %d %q %q: %s", w.Code, stub.calls, sentinels, tc.code, tc.calls, tc.sentinels, w.Body)
			}
			out := w.Body.String() + log.String()
			if strings.Contains(out, protectedTestKey) || strings.Contains(out, "synthetic-") || strings.Contains(out, cookie.Value) {
				t.Fatal("key, native error or cookie in output:", out)
			}
			if tc.code == 200 {
				if w.Header().Get("Cache-Control") != "no-store" || !strings.Contains(w.Body.String(), `"state"`) {
					t.Fatalf("reply %v %s", w.Header(), w.Body)
				}
			}
			if tc.name == "key" && (len(stub.keys) != 1 || stub.keys[0] != protectedTestKey) {
				t.Fatalf("key not passed once: %d", len(stub.keys))
			}
		})
	}
}

// A disconnect the companion did not finish leaves the home sentinel, and
// a write whose outcome is unknown keeps the sentinel it put first, so no
// key comes back into the home while the companion may still hold one.
func TestWebSearchProtectedDisconnectKeepsSentinelUntilAbsent(t *testing.T) {
	_, a, _, _, _ := fixture(t)
	stub := &egressStub{}
	stub.install(t, a)
	a.egressFixture = func(context.Context, string, int, string, string, string) (secrets.EgressState, error) {
		return secrets.EgressReady, nil
	}
	m := Identity{Username: "alice", UID: 1001}
	if _, code := a.protectedSearch(context.Background(), m, "disconnect", ""); code != "companion_unavailable" || len(stub.sentinels) != 0 {
		t.Fatalf("code %q sentinels %v", code, stub.sentinels)
	}
	a.egressFixture = func(context.Context, string, int, string, string, string) (secrets.EgressState, error) {
		return secrets.EgressAbsent, nil
	}
	if _, code := a.protectedSearch(context.Background(), m, "key", protectedTestKey); code != "companion_unavailable" || len(stub.sentinels) != 1 || !stub.sentinels[0] {
		t.Fatalf("a write the companion did not keep: %q %v", code, stub.sentinels)
	}
}

func TestMicrosoftCLIWebSearchKeyConfirmedOnce(t *testing.T) {
	x := newCLIHarness(t)
	stub := &egressStub{}
	stub.install(t, x.a)
	s := x.session()
	tx, code := x.begin(`{"operation":"web-search-key","key":"` + protectedTestKey + `"}`)
	st, claim := x.settings(s, `{"action":"claim","code":"`+code+`"}`)
	if st != 200 || claim["operation"] != "web-search-key" || len(claim) != 3 {
		t.Fatalf("claim %d %v", st, claim)
	}
	// The key is not part of what is confirmed and never shown.
	if st, out := x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"web-search-key","key":"`+protectedTestKey+`"}`); st != 400 {
		t.Fatalf("confirm carrying a key %d %v", st, out)
	}
	if st, out := x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"web-search-key"}`); st != 200 || out["outcome"] != "confirmed" {
		t.Fatalf("confirm %d %v", st, out)
	}
	if strings.Join(stub.calls, ",") != "key" || stub.keys[0] != protectedTestKey || len(stub.sentinels) != 1 || !stub.sentinels[0] {
		t.Fatalf("calls %v sentinels %v", stub.calls, stub.sentinels)
	}
	st, out := x.poll(tx)
	if st != 200 || out["state"] != "done" || out["protected_state"] != "ready" {
		t.Fatalf("run %d %v", st, out)
	}
	for _, tr := range x.c.txs {
		if tr.searchKey != "" {
			t.Fatal("key kept after the run")
		}
	}
	if strings.Contains(x.log.String(), protectedTestKey) {
		t.Fatal("key in log")
	}
	// Disconnect and status run the same way.
	for _, op := range []string{"web-search-disconnect", "web-search-status"} {
		tx, code := x.begin(`{"operation":"` + op + `"}`)
		x.settings(s, `{"action":"claim","code":"`+code+`"}`)
		if st, out := x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"`+op+`"}`); st != 200 || out["outcome"] != "confirmed" {
			t.Fatalf("%s confirm %d %v", op, st, out)
		}
		if _, out := x.poll(tx); out["state"] != "done" || out["protected_state"] != "absent" {
			t.Fatalf("%s run %v", op, out)
		}
	}
	if strings.Join(stub.calls, ",") != "key,disconnect,status" || len(stub.sentinels) != 2 || stub.sentinels[1] {
		t.Fatalf("calls %v sentinels %v", stub.calls, stub.sentinels)
	}
}

func TestMicrosoftCLIWebSearchRefusals(t *testing.T) {
	x := newCLIHarness(t)
	stub := &egressStub{}
	stub.install(t, x.a)
	for _, body := range []string{
		`{"operation":"web-search-key"}`,
		`{"operation":"web-search-key","key":"$BRAVE_API_KEY"}`,
		`{"operation":"web-search-key","key":"OH_SENTINEL_brave_search_not_a_key"}`,
		`{"operation":"web-search-status","key":"` + protectedTestKey + `"}`,
		`{"operation":"status","key":"` + protectedTestKey + `"}`,
		`{"operation":"web-search-disconnect","connection":"` + companionConn + `"}`,
	} {
		if st, _ := x.post(microsoftCLIBeginPath, body, nil, ""); st == 200 {
			t.Errorf("accepted %s", body)
		}
	}
	// A denied or expired key transaction drops the key.
	s := x.session()
	_, code := x.begin(`{"operation":"web-search-key","key":"` + protectedTestKey + `"}`)
	x.settings(s, `{"action":"claim","code":"`+code+`"}`)
	x.settings(s, `{"action":"deny","code":"`+code+`"}`)
	_, code = x.begin(`{"operation":"web-search-key","key":"` + protectedTestKey + `"}`)
	x.settings(s, `{"action":"claim","code":"`+code+`"}`)
	if _, out := x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"web-search-status"}`); out["reason"] != "mismatch" {
		t.Fatalf("mismatch %v", out)
	}
	for _, tr := range x.c.txs {
		if tr.searchKey != "" {
			t.Fatal("a key outlived its denied or failed transaction")
		}
	}
	if len(stub.calls) != 0 {
		t.Fatal("companion reached", stub.calls)
	}
}

// A disconnect paused between its companion call and its sentinel removal
// cannot remove the sentinel of a write that a second request started
// meanwhile: the person's protected operations run one at a time.
func TestWebSearchProtectedOperationsAreSerialized(t *testing.T) {
	_, a, _, _, _ := fixture(t)
	m := Identity{Username: "alice", UID: 1001}
	var mu sync.Mutex
	var order []string
	paused := make(chan struct{})
	release := make(chan struct{})
	a.egressFixture = func(_ context.Context, _ string, _ int, _, op, _ string) (secrets.EgressState, error) {
		mu.Lock()
		order = append(order, "companion:"+op)
		mu.Unlock()
		if op == "disconnect" {
			return secrets.EgressAbsent, nil
		}
		return secrets.EgressReady, nil
	}
	a.sentinelSeam = func(_ context.Context, _ Identity, on bool) error {
		mu.Lock()
		order = append(order, map[bool]string{true: "sentinel:on", false: "sentinel:off"}[on])
		mu.Unlock()
		if !on {
			close(paused)
			<-release
		}
		return nil
	}
	done := make(chan struct{})
	go func() {
		defer close(done)
		unlock := a.protectedLock(m.Username)
		defer unlock()
		a.protectedSearch(context.Background(), m, "disconnect", "")
	}()
	<-paused
	wrote := make(chan struct{})
	go func() {
		defer close(wrote)
		unlock := a.protectedLock(m.Username)
		defer unlock()
		a.protectedSearch(context.Background(), m, "key", protectedTestKey)
	}()
	select {
	case <-wrote:
		t.Fatal("a write ran inside a paused disconnect")
	case <-time.After(50 * time.Millisecond):
	}
	close(release)
	<-done
	<-wrote
	if got := strings.Join(order, ","); got != "companion:disconnect,sentinel:off,sentinel:on,companion:key" {
		t.Fatalf("order %s", got)
	}
}

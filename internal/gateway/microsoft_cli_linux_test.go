package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

// cliHarness drives the CLI routes against a synthetic companion, broker
// and daemon.
type cliHarness struct {
	t      *testing.T
	h      http.Handler
	a      *Auth
	c      *microsoftCLI
	mux    *http.ServeMux
	now    *time.Time
	log    bytes.Buffer
	mu     sync.Mutex
	calls  []secrets.MicrosoftCall
	holds  []string
	ops    []string
	reply  func(secrets.MicrosoftCall) (secrets.MicrosoftControlReply, error)
	holdFn func(action string) ([]string, error)
	deny   bool
}

type cliSession struct {
	cookie *http.Cookie
	csrf   string
}

func newCLIHarness(t *testing.T) *cliHarness {
	h, a, _, _, now := fixture(t)
	x := &cliHarness{t: t, h: h, a: a, now: now, mux: http.NewServeMux()}
	a.log = slog.New(slog.NewJSONHandler(&x.log, nil))
	orig := a.broker
	a.broker = statusBrokerFunc(func(ctx context.Context, r BrokerRequest) (BrokerReply, error) {
		x.mu.Lock()
		x.ops = append(x.ops, r.Operation)
		deny := x.deny
		x.mu.Unlock()
		if deny {
			return BrokerReply{}, BrokerDenied
		}
		return orig.Exchange(ctx, r)
	})
	x.c = newMicrosoftCLI(a, func(_ context.Context, person string, uid int, c secrets.MicrosoftCall) (secrets.MicrosoftControlReply, error) {
		if person != "alice" || uid != 1001 {
			t.Errorf("companion call for %q (%d)", person, uid)
		}
		x.mu.Lock()
		x.calls = append(x.calls, c)
		f := x.reply
		x.mu.Unlock()
		if f != nil {
			return f(c)
		}
		return secrets.MicrosoftControlReply{Version: 1, Connections: []secrets.MicrosoftConnectionView{{Name: companionConn, Level: "full", State: "ready"}}}, nil
	}, func(_ context.Context, m Identity, action, name string) ([]string, error) {
		if m.Username != "alice" || name != companionConn {
			t.Errorf("hold %q for %q", name, m.Username)
		}
		x.mu.Lock()
		x.holds = append(x.holds, action)
		f := x.holdFn
		x.mu.Unlock()
		if f != nil {
			return f(action)
		}
		return nil, nil
	})
	registerMicrosoftCLI(x.mux, x.c)
	return x
}

func (x *cliHarness) session() cliSession {
	flow, c := start(x.t, x.h)
	cookie := callback(x.h, flow, c).Result().Cookies()[1]
	return cliSession{cookie, extractCSRF(x.t, request(x.h, "GET", "/auth/session", cookie).Body.String())}
}

func (x *cliHarness) post(path, body string, s *cliSession, origin string) (int, map[string]any) {
	r := httptest.NewRequest("POST", "https://host.test"+path, strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json")
	if origin != "" {
		r.Header.Set("Origin", origin)
	}
	if s != nil {
		r.AddCookie(s.cookie)
		r.Header.Set("X-Agent-Host-CSRF", s.csrf)
	}
	w := httptest.NewRecorder()
	x.mux.ServeHTTP(w, r)
	if w.Header().Get("Cache-Control") != "no-store" {
		x.t.Fatalf("%s is cacheable", path)
	}
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

func (x *cliHarness) begin(body string) (string, string) {
	x.t.Helper()
	code, out := x.post(microsoftCLIBeginPath, body, nil, "")
	if code != 200 {
		x.t.Fatalf("begin: %d %v", code, out)
	}
	tx, _ := out["transaction"].(string)
	shown, _ := out["code"].(string)
	if len(tx) != 43 || len(shown) != 9 || shown[4] != '-' || out["expires_in"] != float64(300) {
		x.t.Fatalf("begin reply %v", out)
	}
	return tx, shown
}

func (x *cliHarness) settings(s cliSession, body string) (int, map[string]any) {
	return x.post(microsoftCLIConfirmPath, body, &s, "https://host.test")
}

func (x *cliHarness) poll(tx string) (int, map[string]any) {
	return x.post(microsoftCLIRunPath, `{"transaction":"`+tx+`","action":"poll"}`, nil, "")
}

func (x *cliHarness) callList() []secrets.MicrosoftCall {
	x.mu.Lock()
	defer x.mu.Unlock()
	return append([]secrets.MicrosoftCall(nil), x.calls...)
}

func (x *cliHarness) sessionsSeen() []string {
	x.mu.Lock()
	defer x.mu.Unlock()
	var out []string
	for _, c := range x.calls {
		out = append(out, c.Operation+":"+c.Session)
	}
	return out
}

func TestMicrosoftCLIStatusConfirmedOnce(t *testing.T) {
	x := newCLIHarness(t)
	s := x.session()
	tx, code := x.begin(`{"operation":"status"}`)
	if st, out := x.poll(tx); st != 200 || out["state"] != "unconfirmed" {
		t.Fatalf("before claim %d %v", st, out)
	}
	// The code is accepted as shown and without its separator.
	st, claim := x.settings(s, `{"action":"claim","code":"`+strings.ReplaceAll(code, "-", "")+`"}`)
	if st != 200 || claim["operation"] != "status" || claim["connection"] != nil {
		t.Fatalf("claim %d %v", st, claim)
	}
	if len(x.callList()) != 0 {
		t.Fatal("a claim reached the companion")
	}
	if st, out := x.poll(tx); st != 200 || out["state"] != "unconfirmed" {
		t.Fatalf("claimed but unconfirmed %d %v", st, out)
	}
	st, out := x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"status"}`)
	if st != 200 || out["outcome"] != "confirmed" {
		t.Fatalf("confirm %d %v", st, out)
	}
	if len(x.callList()) != 1 || x.callList()[0].Operation != "status" || len(x.callList()[0].Session) != 64 || x.callList()[0].Session == microsoftCompanionSession(session{}) {
		t.Fatalf("companion calls %+v", x.callList())
	}
	st, out = x.poll(tx)
	conns, _ := out["connections"].([]any)
	if st != 200 || out["state"] != "done" || len(conns) != 1 {
		t.Fatalf("run %d %v", st, out)
	}
	// Single use: the code confirms nothing again, and reads run nothing.
	if st, _ := x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"status"}`); st != 404 {
		t.Fatal("replayed confirm", st)
	}
	x.poll(tx)
	if len(x.callList()) != 1 {
		t.Fatal("the operation ran again", x.callList())
	}
	*x.now = x.now.Add(cliTxFinished)
	if st, _ := x.poll(tx); st != 404 {
		t.Fatal("finished transaction outlived its window", st)
	}
	for _, secret := range []string{tx, code, strings.ReplaceAll(code, "-", ""), s.cookie.Value} {
		if strings.Contains(x.log.String(), secret) {
			t.Fatal("secret in log")
		}
	}
}

func TestMicrosoftCLIBeginRefusals(t *testing.T) {
	x := newCLIHarness(t)
	for _, tc := range []struct{ name, body, origin string }{
		{"browser origin", `{"operation":"status"}`, "https://host.test"},
		{"status with connection", `{"operation":"status","connection":"` + companionConn + `"}`, ""},
		{"disconnect without connection", `{"operation":"disconnect"}`, ""},
		{"move without level", `{"operation":"move","connection":"` + companionConn + `"}`, ""},
		{"move bad level", `{"operation":"move","connection":"` + companionConn + `","level":"app_folder"}`, ""},
		{"bad name", `{"operation":"disconnect","connection":"../x"}`, ""},
		{"unknown operation", `{"operation":"token"}`, ""},
		{"extra field", `{"operation":"status","person":"bob"}`, ""},
	} {
		if st, _ := x.post(microsoftCLIBeginPath, tc.body, nil, tc.origin); st == 200 {
			t.Errorf("%s: accepted", tc.name)
		}
	}
	for range cliTxMax {
		x.begin(`{"operation":"status"}`)
	}
	if st, _ := x.post(microsoftCLIBeginPath, `{"operation":"status"}`, nil, ""); st != 503 {
		t.Fatal("full table accepted", st)
	}
	*x.now = x.now.Add(cliTxUnconfirmed)
	x.begin(`{"operation":"status"}`)
}

func TestMicrosoftCLIClaimIsTheSessionsAlone(t *testing.T) {
	x := newCLIHarness(t)
	s, other := x.session(), x.session()
	tx, code := x.begin(`{"operation":"disconnect","connection":"` + companionConn + `"}`)
	if st, _ := x.post(microsoftCLIConfirmPath, `{"action":"claim","code":"`+code+`"}`, nil, "https://host.test"); st != 401 {
		t.Fatal("claim without session", st)
	}
	bad := s
	bad.csrf = ""
	if st, _ := x.settings(bad, `{"action":"claim","code":"`+code+`"}`); st != 403 {
		t.Fatal("claim without csrf", st)
	}
	if st, _ := x.post(microsoftCLIConfirmPath, `{"action":"claim","code":"`+code+`"}`, &s, "https://other.test"); st != 403 {
		t.Fatal("claim from another origin", st)
	}
	if st, out := x.settings(s, `{"action":"claim","code":"`+code+`"}`); st != 200 || out["connection"] != companionConn {
		t.Fatal("claim", st, out)
	}
	if st, _ := x.settings(other, `{"action":"claim","code":"`+code+`"}`); st != 404 {
		t.Fatal("another session claimed it", st)
	}
	if st, _ := x.settings(other, `{"action":"confirm","code":"`+code+`","operation":"disconnect","connection":"`+companionConn+`"}`); st != 404 {
		t.Fatal("another session confirmed it", st)
	}
	if len(x.callList()) != 0 {
		t.Fatal("companion reached", x.callList())
	}
	if st, out := x.settings(s, `{"action":"deny","code":"`+code+`"}`); st != 200 || out["outcome"] != "denied" {
		t.Fatal("deny", st, out)
	}
	if _, out := x.poll(tx); out["state"] != "denied" {
		t.Fatal("run after deny", out)
	}
	if len(x.callList())+len(x.holds) != 0 {
		t.Fatal("a denied operation ran")
	}
}

func TestMicrosoftCLIWrongCodesAreLimited(t *testing.T) {
	x := newCLIHarness(t)
	s := x.session()
	_, code := x.begin(`{"operation":"status"}`)
	wrong := "BBBB-BBBB"
	if code == wrong {
		wrong = "CCCC-CCCC"
	}
	for i := range cliMissLimit {
		if st, _ := x.settings(s, `{"action":"claim","code":"`+wrong+`"}`); st != 404 {
			t.Fatal("miss", i, st)
		}
	}
	// Past the limit even the right code is refused, for every session of
	// the person, until the window passes.
	if st, _ := x.settings(x.session(), `{"action":"claim","code":"`+code+`"}`); st != 429 {
		t.Fatal("limit", st)
	}
	*x.now = x.now.Add(cliMissWindow)
	_, code = x.begin(`{"operation":"status"}`)
	if st, _ := x.settings(s, `{"action":"claim","code":"`+code+`"}`); st != 200 {
		t.Fatal("after window", st)
	}
	for _, body := range []string{`{"action":"claim","code":"AEIO-0000"}`, `{"action":"claim","code":"` + code + `","operation":"status"}`, `{"action":"approve","code":"` + code + `"}`} {
		if st, _ := x.settings(s, body); st != 400 {
			t.Fatal("malformed", body, st)
		}
	}
}

func TestMicrosoftCLIMismatchRunsNothing(t *testing.T) {
	x := newCLIHarness(t)
	s := x.session()
	tx, code := x.begin(`{"operation":"disconnect","connection":"` + companionConn + `"}`)
	x.settings(s, `{"action":"claim","code":"`+code+`"}`)
	other := strings.Replace(companionConn, "person@", "other@", 1)
	st, out := x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"disconnect","connection":"`+other+`"}`)
	if st != 200 || out["outcome"] != "failed" || out["reason"] != "mismatch" {
		t.Fatal("mismatch", st, out)
	}
	if _, out := x.poll(tx); out["state"] != "failed" || out["reason"] != "mismatch" {
		t.Fatal("run", out)
	}
	if st, _ := x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"disconnect","connection":"`+companionConn+`"}`); st != 404 {
		t.Fatal("a mismatch left the code usable", st)
	}
	if len(x.callList())+len(x.holds) != 0 {
		t.Fatal("ran", x.callList(), x.holds)
	}
}

func TestMicrosoftCLIDisconnect(t *testing.T) {
	for _, tc := range []struct {
		name    string
		holdErr error
		state   string
	}{
		{"done", nil, "done"},
		{"entries already gone", errHoldMissing, "done"},
		{"daemon refused", errHoldRefused, "failed"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			x := newCLIHarness(t)
			x.holdFn = func(string) ([]string, error) { return nil, tc.holdErr }
			s := x.session()
			tx, code := x.begin(`{"operation":"disconnect","connection":"` + companionConn + `"}`)
			x.settings(s, `{"action":"claim","code":"`+code+`"}`)
			x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"disconnect","connection":"`+companionConn+`"}`)
			if len(x.callList()) != 1 || x.callList()[0].Operation != "disconnect" || x.callList()[0].Connection != companionConn || strings.Join(x.holds, ",") != "unhold" {
				t.Fatal("calls", x.callList(), x.holds)
			}
			if _, out := x.poll(tx); out["state"] != tc.state {
				t.Fatal("run", out)
			}
		})
	}
}

func TestMicrosoftCLIWithdrawnPersonRunsNothing(t *testing.T) {
	x := newCLIHarness(t)
	s := x.session()
	tx, code := x.begin(`{"operation":"status"}`)
	x.settings(s, `{"action":"claim","code":"`+code+`"}`)
	x.deny = true
	_, out := x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"status"}`)
	if out["outcome"] != "failed" || out["reason"] != "session_ended" || len(x.callList()) != 0 {
		t.Fatal("withdrawn", out, x.callList())
	}
	if _, out := x.poll(tx); out["reason"] != "session_ended" {
		t.Fatal(out)
	}
}

// movingCompanion answers a move as the companion would: the sign-in waits
// for its code until done is set, under the session that began it.
func movingCompanion(x *cliHarness, done *bool) {
	var session string
	x.reply = func(c secrets.MicrosoftCall) (secrets.MicrosoftControlReply, error) {
		r := secrets.MicrosoftControlReply{Version: 1, Connections: []secrets.MicrosoftConnectionView{}}
		switch c.Operation {
		case "signin":
			session = c.Session
		case "session-end", "cancel":
			return r, nil
		}
		if c.Session != session {
			return r, nil
		}
		if *done {
			r.Connections = append(r.Connections, secrets.MicrosoftConnectionView{Name: companionConn, Level: "read", State: "ready"})
			r.SignIn = &secrets.MicrosoftSignInView{State: secrets.SignInDone, Connection: companionConn, Level: "read"}
			return r, nil
		}
		e := x.now.Add(15 * time.Minute)
		r.SignIn = &secrets.MicrosoftSignInView{State: secrets.SignInWaiting, Connection: companionConn, Level: "read", UserCode: "ABCD-EFGH", URI: "https://microsoft.com/devicelogin", ExpiresAt: &e}
		return r, nil
	}
}

func confirmMove(x *cliHarness, s cliSession) string {
	tx, code := x.begin(`{"operation":"move","connection":"` + companionConn + `","level":"read"}`)
	if _, claim := x.settings(s, `{"action":"claim","code":"`+code+`"}`); claim["level"] != "read" {
		x.t.Fatal("claim", claim)
	}
	if _, out := x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"move","connection":"`+companionConn+`","level":"read"}`); out["outcome"] != "confirmed" {
		x.t.Fatal("confirm", out)
	}
	return tx
}

func TestMicrosoftCLIMove(t *testing.T) {
	x := newCLIHarness(t)
	done := false
	movingCompanion(x, &done)
	x.holdFn = func(string) ([]string, error) { return []string{"~/OneDrive"}, nil }
	s := x.session()
	tx := confirmMove(x, s)
	if len(x.callList()) != 1 || x.callList()[0].Operation != "signin" || x.callList()[0].Level != "read" {
		t.Fatal("signin", x.callList())
	}
	_, out := x.poll(tx)
	si, _ := out["sign_in"].(map[string]any)
	if out["state"] != "running" || si["user_code"] != "ABCD-EFGH" || si["expires_in"] != float64(900) {
		t.Fatal("waiting", out)
	}
	if len(x.holds) != 0 {
		t.Fatal("held before the sign-in finished")
	}
	x.mu.Lock()
	x.ops = nil
	x.mu.Unlock()
	done = true
	_, out = x.poll(tx)
	kept, _ := out["kept_directories"].([]any)
	if out["state"] != "done" || len(kept) != 1 || out["sign_in"] != nil {
		t.Fatal("done", out)
	}
	if strings.Join(x.ops, ",") != "authorize,authorize,authorize,companion_use,authorize" || strings.Join(x.holds, ",") != "hold" {
		t.Fatal("cutover order", x.ops, x.holds)
	}
	// Every companion call of the move was under the transaction's own
	// binding, never a Settings session's.
	for _, c := range x.callList() {
		if c.Session != x.callList()[0].Session || c.Session == microsoftCompanionSession(session{}) {
			t.Fatal("binding", c)
		}
	}
	x.poll(tx)
	if len(x.holds) != 1 {
		t.Fatal("cut over twice")
	}
}

func TestMicrosoftCLIMoveEndsWithItsAuthority(t *testing.T) {
	for _, tc := range []string{"logout", "cancel", "expiry", "activate refused"} {
		t.Run(tc, func(t *testing.T) {
			x := newCLIHarness(t)
			done := false
			movingCompanion(x, &done)
			s := x.session()
			tx := confirmMove(x, s)
			var out map[string]any
			switch tc {
			case "logout":
				x.a.mu.Lock()
				_ = x.a.changedSessions(func(next map[string]session) { clear(next) })
				x.a.mu.Unlock()
				_, out = x.poll(tx)
			case "cancel":
				_, out = x.post(microsoftCLIRunPath, `{"transaction":"`+tx+`","action":"cancel"}`, nil, "")
			case "expiry":
				*x.now = x.now.Add(cliTxRunning)
				var st int
				st, out = x.poll(tx)
				if st != 404 {
					t.Fatal("expired transaction answered", st)
				}
			case "activate refused":
				done = true
				orig := x.a.broker
				x.a.broker = statusBrokerFunc(func(ctx context.Context, r BrokerRequest) (BrokerReply, error) {
					if r.Operation == "companion_use" {
						return BrokerReply{}, errors.New("synthetic refusal")
					}
					return orig.Exchange(ctx, r)
				})
				_, out = x.poll(tx)
				if out["reason"] != "activate" || len(x.holds) != 0 {
					t.Fatal("activate", out, x.holds)
				}
				return
			}
			if tc != "expiry" && (out["state"] != "failed" || out["sign_in"] != nil) {
				t.Fatal("still running", out)
			}
			deadline := time.Now().Add(5 * time.Second)
			for !strings.Contains(strings.Join(x.sessionsSeen(), ","), "session-end:"+x.callList()[0].Session) {
				if time.Now().After(deadline) {
					t.Fatal("sign-in not ended", x.sessionsSeen())
				}
				time.Sleep(10 * time.Millisecond)
			}
			if len(x.holds) != 0 {
				t.Fatal("held", x.holds)
			}
		})
	}
}

func TestMicrosoftCLIRunRefusals(t *testing.T) {
	x := newCLIHarness(t)
	tx, _ := x.begin(`{"operation":"status"}`)
	for _, tc := range []struct{ body, origin string }{
		{`{"transaction":"` + tx + `","action":"poll"}`, "https://host.test"},
		{`{"transaction":"` + tx + `","action":"confirm"}`, ""},
		{`{"transaction":"short","action":"poll"}`, ""},
		{`{"transaction":"` + strings.Repeat("A", 43) + `","action":"poll"}`, ""},
	} {
		if st, _ := x.post(microsoftCLIRunPath, tc.body, nil, tc.origin); st == 200 {
			t.Error("accepted", tc.body, tc.origin)
		}
	}
}

// gate blocks the companion's answer to op until released.
func gate(x *cliHarness, op string) (entered chan struct{}, release chan struct{}) {
	entered, release = make(chan struct{}), make(chan struct{})
	inner := x.reply
	var once sync.Once
	x.reply = func(c secrets.MicrosoftCall) (secrets.MicrosoftControlReply, error) {
		if c.Operation == op {
			once.Do(func() {
				close(entered)
				<-release
			})
		}
		return inner(c)
	}
	return entered, release
}

func waitSessionEnd(t *testing.T, x *cliHarness, session string, after int) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for {
		seen := x.sessionsSeen()
		for i := after; i < len(seen); i++ {
			if seen[i] == "session-end:"+session {
				return
			}
		}
		if time.Now().After(deadline) {
			t.Fatal("sign-in not ended", seen)
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func TestMicrosoftCLICancelFencesABlockedStep(t *testing.T) {
	x := newCLIHarness(t)
	done := true
	movingCompanion(x, &done)
	s := x.session()
	// The sign-in is already done; the poll blocks reading it.
	done = false
	tx := confirmMove(x, s)
	done = true
	entered, release := gate(x, "status")
	polled := make(chan map[string]any)
	go func() { _, out := x.poll(tx); polled <- out }()
	<-entered
	_, out := x.post(microsoftCLIRunPath, `{"transaction":"`+tx+`","action":"cancel"}`, nil, "")
	if out["reason"] != "cancelled" {
		t.Fatal("cancel", out)
	}
	close(release)
	if out := <-polled; out["state"] != "failed" || out["reason"] != "cancelled" {
		t.Fatal("blocked poll", out)
	}
	x.mu.Lock()
	defer x.mu.Unlock()
	if len(x.holds) != 0 || strings.Contains(strings.Join(x.ops, ","), "companion_use") {
		t.Fatal("a cancelled move cut over", x.ops, x.holds)
	}
}

func TestMicrosoftCLICancelDuringSignInStartEndsIt(t *testing.T) {
	x := newCLIHarness(t)
	done := false
	movingCompanion(x, &done)
	s := x.session()
	entered, release := gate(x, "signin")
	tx, code := x.begin(`{"operation":"move","connection":"` + companionConn + `","level":"read"}`)
	x.settings(s, `{"action":"claim","code":"`+code+`"}`)
	confirmed := make(chan struct{})
	go func() {
		x.settings(s, `{"action":"confirm","code":"`+code+`","operation":"move","connection":"`+companionConn+`","level":"read"}`)
		close(confirmed)
	}()
	<-entered
	x.post(microsoftCLIRunPath, `{"transaction":"`+tx+`","action":"cancel"}`, nil, "")
	before := len(x.sessionsSeen())
	close(release)
	<-confirmed
	// The attempt created after the cancel is ended too.
	waitSessionEnd(t, x, x.callList()[0].Session, before)
}

func TestMicrosoftCLILogoutEndsTheSignInWithoutAnotherRead(t *testing.T) {
	x := newCLIHarness(t)
	x.a.endMessaging = func(s session) { x.c.endSession(s.id) }
	done := false
	movingCompanion(x, &done)
	s := x.session()
	tx := confirmMove(x, s)
	x.a.mu.Lock()
	_ = x.a.changedSessions(func(next map[string]session) { clear(next) })
	x.a.mu.Unlock()
	waitSessionEnd(t, x, x.callList()[0].Session, 0)
	if _, out := x.poll(tx); out["reason"] != "session_ended" || out["sign_in"] != nil {
		t.Fatal(out)
	}
}

func TestMicrosoftCLIMoveNeedsTheConfirmedLevel(t *testing.T) {
	x := newCLIHarness(t)
	// The companion holds the connection at full, and the move's sign-in
	// is gone (the companion restarted).
	x.reply = func(c secrets.MicrosoftCall) (secrets.MicrosoftControlReply, error) {
		r := secrets.MicrosoftControlReply{Version: 1, Connections: []secrets.MicrosoftConnectionView{{Name: companionConn, Level: "full", State: "ready"}}}
		if c.Operation == "signin" {
			e := x.now.Add(time.Minute)
			r.SignIn = &secrets.MicrosoftSignInView{State: secrets.SignInWaiting, Connection: companionConn, Level: "read", UserCode: "ABCD-EFGH", URI: "https://microsoft.com/devicelogin", ExpiresAt: &e}
		}
		return r, nil
	}
	tx := confirmMove(x, x.session())
	if _, out := x.poll(tx); out["state"] != "failed" {
		t.Fatal("cut over at another level", out)
	}
	if len(x.holds) != 0 {
		t.Fatal(x.holds)
	}
}

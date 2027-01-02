package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

// accessFake models the broker's two sources: authorize and ensure follow
// the union, and admit/withdraw follow the broker's rules. lose makes the
// next write commit and then lose its reply.
type accessFake struct {
	*fakeBroker
	amu        sync.Mutex
	operator   map[string]bool
	runtime    map[string]string
	on         bool
	lose       bool
	refuse     error
	onWithdraw func()
	onAdmit    func()
	// stopFails makes that many withdrawals commit and then report the
	// listener stop as failed, as the broker's state_unavailable does.
	stopFails int
	// stopRevoked counts root's revocation stops; revokedStopFails makes
	// that many fail.
	stopRevoked, revokedStopFails int
	// removals are scheduled removals (removal_linux_test.go).
	removals   map[string]*RemovalState
	onSchedule func()
	// kept records each withdrawal's keepAccount.
	kept []bool
	// readFails makes AccessRead fail; refuseSchedule makes ScheduleRemoval
	// refuse definitely.
	readFails      bool
	refuseSchedule error
}

func (b *accessFake) StopRevoked(context.Context) error {
	b.amu.Lock()
	defer b.amu.Unlock()
	b.stopRevoked++
	if b.revokedStopFails > 0 {
		b.revokedStopFails--
		return ErrAccessUncertain
	}
	return nil
}

func newAccessFake() *accessFake {
	return &accessFake{fakeBroker: newFakeBroker(), operator: map[string]bool{"42": true}, runtime: map[string]string{"43": "admitted"}, on: true}
}
func (b *accessFake) admitted(id string) bool {
	b.amu.Lock()
	defer b.amu.Unlock()
	return b.operator[id] || b.runtime[id] == "admitted"
}
func (b *accessFake) Exchange(ctx context.Context, r BrokerRequest) (BrokerReply, error) {
	if !b.admitted(r.ID) {
		return BrokerReply{}, BrokerDenied
	}
	return b.fakeBroker.Exchange(ctx, r)
}
func (b *accessFake) ListBound(context.Context) ([]BoundUser, error) {
	return []BoundUser{{ID: "42", Username: "alice"}, {ID: "43", Username: "bob"}}, nil
}
func (b *accessFake) LookupBound(_ context.Context, id string) (bool, error) {
	b.fakeBroker.mu.Lock()
	defer b.fakeBroker.mu.Unlock()
	_, ok := b.routes[id]
	return ok && !b.unbound[id], nil
}
func (b *accessFake) row(id string) []AccessRow {
	b.fakeBroker.mu.Lock()
	route, bound := b.routes[id]
	bound = bound && !b.unbound[id]
	b.fakeBroker.mu.Unlock()
	state := "allowed"
	if bound {
		state = "joined"
	}
	switch {
	case b.operator[id]:
		return []AccessRow{{ID: id, Source: "operator", State: state, Username: route.Username}}
	case b.runtime[id] == "withdrawn":
		return []AccessRow{{ID: id, Source: "site_admin", State: "withdrawn", Username: route.Username, LoginHint: "hint", Actor: "42", At: "2026-10-24T09:30:00Z", Removal: b.removals[id]}}
	case b.runtime[id] != "":
		return []AccessRow{{ID: id, Source: "site_admin", State: state, Username: route.Username, LoginHint: "hint", Actor: "42", At: "2026-10-24T09:30:00Z"}}
	}
	return []AccessRow{}
}
func (b *accessFake) AccessList(context.Context) (AccessPage, error) {
	b.amu.Lock()
	defer b.amu.Unlock()
	p := AccessPage{Mode: "allowlist", RuntimeAdmission: b.on}
	for _, id := range []string{"42", "43", "44", "45"} {
		p.Rows = append(p.Rows, b.row(id)...)
	}
	return p, nil
}
func (b *accessFake) AccessRead(_ context.Context, id string) (AccessPage, error) {
	b.amu.Lock()
	defer b.amu.Unlock()
	if b.readFails {
		return AccessPage{}, ErrBrokerUnavailable
	}
	return AccessPage{Mode: "allowlist", RuntimeAdmission: b.on, Rows: b.row(id)}, nil
}
func (b *accessFake) Admit(_ context.Context, id, hint, _ string) (AccessRow, error) {
	if b.onAdmit != nil {
		b.onAdmit()
	}
	b.amu.Lock()
	defer b.amu.Unlock()
	if b.refuse != nil {
		return AccessRow{}, b.refuse
	}
	if !b.on {
		return AccessRow{}, ErrAccessDisabled
	}
	if hint == "" {
		return AccessRow{}, ErrAccessRefused
	}
	b.runtime[id] = "admitted"
	if b.lose {
		b.lose = false
		return AccessRow{}, ErrAccessUncertain
	}
	return b.row(id)[0], nil
}
func (b *accessFake) Withdraw(_ context.Context, id, _ string, keep bool) (AccessRow, error) {
	if b.onWithdraw != nil {
		b.onWithdraw()
	}
	b.amu.Lock()
	defer b.amu.Unlock()
	b.kept = append(b.kept, keep)
	if b.refuse != nil {
		return AccessRow{}, b.refuse
	}
	if b.operator[id] {
		return AccessRow{}, ErrOperatorOwned
	}
	if b.lose {
		b.lose = false
		return AccessRow{}, ErrAccessUncertain
	}
	if b.runtime[id] == "" {
		return AccessRow{ID: id, Source: "site_admin", State: "removed"}, nil
	}
	if bound, _ := b.LookupBound(context.Background(), id); !bound {
		delete(b.runtime, id)
		return AccessRow{ID: id, Source: "site_admin", State: "removed"}, nil
	}
	b.runtime[id] = "withdrawn"
	if b.stopFails > 0 {
		b.stopFails--
		return AccessRow{}, ErrAccessUncertain
	}
	return b.row(id)[0], nil
}

type directoryProvider struct {
	*fakeProvider
	users map[string]GitHubUser
}

func (d directoryProvider) LookupLogin(_ context.Context, login string) (GitHubUser, error) {
	for _, u := range d.users {
		if strings.EqualFold(u.Login, login) {
			if u.Type != "User" {
				return GitHubUser{}, ErrGitHubNotUser
			}
			return u, nil
		}
	}
	return GitHubUser{}, ErrGitHubUserNotFound
}
func (d directoryProvider) LookupID(_ context.Context, id string) (GitHubUser, error) {
	u, ok := d.users[id]
	if !ok {
		return GitHubUser{}, ErrGitHubUserNotFound
	}
	return u, nil
}

// blockingSink holds the token handoff so a withdrawal can run inside it.
type blockingSink struct {
	fakeSink
	during func()
}

func (s *blockingSink) Deliver(ctx context.Context, m Identity, id, token string) (Handoff, error) {
	if s.during != nil {
		s.during()
	}
	return s.fakeSink.Deliver(ctx, m, id, token)
}

type accessHarness struct {
	t        *testing.T
	dir      string
	broker   *accessFake
	provider *fakeProvider
	sink     *blockingSink
	auth     *Auth
	h        http.Handler
}

func newAccessHarness(t *testing.T) *accessHarness {
	t.Helper()
	x := &accessHarness{t: t, dir: t.TempDir(), broker: newAccessFake(), provider: &fakeProvider{token: strings.Repeat("Z", 64), id: "42", login: "alice"}, sink: &blockingSink{}}
	x.restart()
	if e := x.auth.changeDefaultLimitFor("", 1<<30); e != nil {
		t.Fatal(e)
	}
	if e := x.auth.changeRole(context.Background(), "42", true); e != nil {
		t.Fatal(e)
	}
	return x
}

// restart builds a new gateway from the same private state files.
// Set the logger before loading keys so checks observe both layers' events.
func (x *accessHarness) captureKeyLogs(t *testing.T, w io.Writer) {
	t.Helper()
	x.auth.log = CallbackLogger(w)
	if err := x.auth.loadKeys(filepath.Join(x.dir, "site-ai-key.json")); err != nil {
		t.Fatal(err)
	}
}

// installServiceKey starts a test case with a previously saved service key.
func (x *accessHarness) installServiceKey(t *testing.T, name string, fields map[string]any) {
	t.Helper()
	fields["version"], fields["set_at"] = 1, "2026-10-24T09:00:00Z"
	body, err := json.Marshal(fields)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(x.dir, name), body, 0600); err != nil {
		t.Fatal(err)
	}
	if err := x.auth.loadKeys(filepath.Join(x.dir, "site-ai-key.json")); err != nil {
		t.Fatal(err)
	}
}

func (x *accessHarness) restart() {
	x.t.Helper()
	now := time.Date(2026, 10, 24, 9, 0, 0, 0, time.UTC)
	provider := directoryProvider{x.provider, map[string]GitHubUser{"42": {ID: "42", Login: "alice", Type: "User"}, "43": {ID: "43", Login: "bob", Type: "User"}, "44": {ID: "44", Login: "carol", Type: "User"}, "45": {ID: "45", Login: "acme", Type: "Organization"}}}
	a, e := NewAuth(OAuthConfig{ClientID: "fixture", ClientSecret: "fixture", Origin: "https://host.test", CallbackURL: "https://host.test/auth/github/callback"}, AuthOptions{Provider: provider, Sink: x.sink, Broker: x.broker, Now: func() time.Time { return now }, SessionFile: filepath.Join(x.dir, "sessions.json"), AdminFile: filepath.Join(x.dir, "administration.json"), SiteKeyFile: filepath.Join(x.dir, "site-ai-key.json")})
	if e != nil {
		x.t.Fatal(e)
	}
	x.auth, x.h = a, NewWithAuth("", a)
}

// login signs id in and returns its cookie, or nil when refused.
func (x *accessHarness) login(id, name string) *http.Cookie {
	x.t.Helper()
	x.provider.id, x.provider.login = id, name
	state, flow := start(x.t, x.h)
	w := callback(x.h, state, flow)
	if w.Code != 303 {
		return nil
	}
	return w.Result().Cookies()[1]
}
func (x *accessHarness) live(c *http.Cookie) bool {
	return request(x.h, "GET", "/auth/session", c).Code == 200
}
func (x *accessHarness) file(name string) string {
	b, _ := os.ReadFile(filepath.Join(x.dir, name))
	return string(b)
}
func (x *accessHarness) sessionsOf(id string) int {
	x.auth.mu.Lock()
	defer x.auth.mu.Unlock()
	n := 0
	for _, s := range x.auth.sessions {
		if s.identity.Subject == id {
			n++
		}
	}
	return n
}

// Withdrawal records a durable deny and removes the sessions before the
// broker is asked, so that each crash point between the steps stays closed.
func TestWithdrawalOrderAndRestore(t *testing.T) {
	x := newAccessHarness(t)
	bob := x.login("43", "bob")
	if bob == nil {
		t.Fatal("runtime-admitted login")
	}
	x.broker.onWithdraw = func() {
		if !strings.Contains(x.file("administration.json"), `"denied":["43"]`) {
			t.Error("broker asked before the deny was durable")
		}
		if x.sessionsOf("43") != 0 || strings.Contains(x.file("sessions.json"), `"subject":"43"`) {
			t.Error("broker asked before the sessions were removed")
		}
		if !x.broker.admitted("43") {
			t.Error("sessions removed after the broker stopped authorizing")
		}
	}
	row, err := x.auth.withdrawAccess(context.Background(), "42", "43", false)
	if err != nil || row.State != "withdrawn" {
		t.Fatal(row, err)
	}
	if x.live(bob) || x.login("43", "bob") != nil {
		t.Fatal("withdrawn person still reaches the web")
	}
	x.broker.onWithdraw = nil
	// Restore removes leftovers first and lifts the deny only after the reply.
	x.broker.onAdmit = func() {
		if !strings.Contains(x.file("administration.json"), `"denied":["43"]`) {
			t.Error("deny cleared before the broker confirmed")
		}
	}
	row, err = x.auth.admitAccess(context.Background(), "42", "43")
	if err != nil || row.State != "joined" || strings.Contains(x.file("administration.json"), "denied") {
		t.Fatal(row, err, x.file("administration.json"))
	}
	again := x.login("43", "bob")
	if again == nil || x.live(bob) {
		t.Fatal("restore did not readmit, or revived the old cookie")
	}
	x.auth.mu.Lock()
	for _, s := range x.auth.sessions {
		if s.identity.Subject == "43" && s.identity.UID != 1002 {
			t.Error("restore changed the account", s.identity)
		}
	}
	x.auth.mu.Unlock()
}

// A withdrawal the broker committed but whose daemon stop failed is
// uncertain: the deny and session removal stand, a repeat finishes the stop
// without lifting the deny, and restore still lifts it on the broker's reply.
func TestWithdrawalFailedStopKeepsDeny(t *testing.T) {
	x := newAccessHarness(t)
	bob := x.login("43", "bob")
	x.broker.stopFails = 1
	if _, err := x.auth.withdrawAccess(context.Background(), "42", "43", false); !errors.Is(err, ErrAccessUncertain) {
		t.Fatal(err)
	}
	if !strings.Contains(x.file("administration.json"), `"denied":["43"]`) || x.live(bob) || x.login("43", "bob") != nil {
		t.Fatal("a failed stop reopened access")
	}
	if status, code := accessReason(ErrAccessUncertain); status != 503 || code != "outcome_uncertain" {
		t.Fatal(status, code)
	}
	row, err := x.auth.withdrawAccess(context.Background(), "42", "43", false)
	if err != nil || row.State != "withdrawn" || !strings.Contains(x.file("administration.json"), `"denied":["43"]`) {
		t.Fatal("repeat after a failed stop", row, err, x.file("administration.json"))
	}
	x.broker.stopFails = 1
	if _, err := x.auth.withdrawAccess(context.Background(), "42", "43", false); !errors.Is(err, ErrAccessUncertain) {
		t.Fatal(err)
	}
	row, err = x.auth.admitAccess(context.Background(), "42", "43")
	if err != nil || row.State != "joined" || strings.Contains(x.file("administration.json"), "denied") {
		t.Fatal("restore after a failed stop", row, err)
	}
	if x.login("43", "bob") == nil {
		t.Fatal("restore after a failed stop did not readmit")
	}
}

// Root's revocation stop names nobody, is relayed to the broker as is, and
// a failed stop is uncertain so host apply reports it and can ask again.
func TestRevocationStopControl(t *testing.T) {
	x := newAccessHarness(t)
	b, err := x.auth.AdminControl(context.Background(), []byte(`{"operation":"access_stop_revoked"}`))
	if err != nil || string(b) != `{"ok":true}` || x.broker.stopRevoked != 1 {
		t.Fatal(string(b), err, x.broker.stopRevoked)
	}
	x.broker.revokedStopFails = 1
	if _, err = x.auth.AdminControl(context.Background(), []byte(`{"operation":"access_stop_revoked"}`)); AdminControlError(err) != "outcome_uncertain" || x.broker.stopRevoked != 2 {
		t.Fatal(err, x.broker.stopRevoked)
	}
	for _, bad := range []string{`{"operation":"access_stop_revoked","subject":"43"}`, `{"operation":"access_stop_revoked","login":"bob"}`, `{"operation":"access_stop_revoked","unit":"x"}`} {
		if _, err = x.auth.AdminControl(context.Background(), []byte(bad)); err == nil {
			t.Error("accepted", bad)
		}
	}
	if x.broker.stopRevoked != 2 {
		t.Fatal("a refused request reached the broker")
	}
}

func TestAccessRemoveControlDeadlineCoversTheStop(t *testing.T) {
	for _, op := range []string{`{"operation":"access_remove","subject":"43"}`, `{"operation":"access_stop_revoked"}`} {
		if AdminControlDeadline([]byte(op)) < 95*time.Second {
			t.Fatal("root's control gives up before the broker's stop budget", op)
		}
	}
	if AdminControlDeadline([]byte(`{"operation":"access_list"}`)) != 5*time.Second {
		t.Fatal("other operations keep the short deadline")
	}
}

// A lost broker reply leaves the subject refused by the gateway, through a
// gateway restart, and nothing repeats the withdrawal.
func TestUncertainWithdrawalStaysClosedAcrossRestart(t *testing.T) {
	x := newAccessHarness(t)
	bob := x.login("43", "bob")
	x.broker.lose = true
	x.broker.amu.Lock()
	x.broker.refuse = nil
	x.broker.amu.Unlock()
	// The fake commits nothing on a lost withdraw: the broker still admits.
	if _, err := x.auth.withdrawAccess(context.Background(), "42", "43", false); !errors.Is(err, ErrAccessUncertain) {
		t.Fatal(err)
	}
	if !x.broker.admitted("43") {
		t.Fatal("fixture")
	}
	x.restart()
	if x.live(bob) || x.login("43", "bob") != nil {
		t.Fatal("deny lost across restart")
	}
	view, err := x.auth.accessList(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	for _, e := range view.Entries {
		if e.ID == "43" && (!e.Denied || e.State != "joined") {
			t.Fatal("uncertain withdrawal not visible", e)
		}
	}
	// A crash after the deny but before session removal: the deny alone
	// refuses the old cookie, and restore removes it before readmitting.
	x2 := newAccessHarness(t)
	carolCookie := x2.login("43", "bob")
	x2.auth.mu.Lock()
	if e := x2.auth.setDenyLocked("43", true); e != nil {
		t.Fatal(e)
	}
	x2.auth.mu.Unlock()
	x2.restart()
	if x2.live(carolCookie) {
		t.Fatal("deny without session removal let a cookie through")
	}
	if _, err := x2.auth.admitAccess(context.Background(), "42", "43"); err != nil {
		t.Fatal(err)
	}
	if x2.live(carolCookie) {
		t.Fatal("restore revived a leftover session")
	}
}

// A login whose token handoff is in progress when the withdrawal runs gets
// no session; an open relay ends with the session.
func TestWithdrawalRacesLoginAndRelays(t *testing.T) {
	x := newAccessHarness(t)
	bob := x.login("43", "bob")
	req := httptest.NewRequest("GET", "https://host.test/", nil)
	req.AddCookie(bob)
	s, ok := x.auth.authenticated(req)
	if !ok {
		t.Fatal("session")
	}
	relay, release, ok := x.auth.liveRequest(req, s)
	if !ok {
		t.Fatal("relay")
	}
	defer release()
	x.sink.during = func() {
		x.sink.during = nil
		if _, err := x.auth.withdrawAccess(context.Background(), "42", "43", false); err != nil {
			t.Error(err)
		}
	}
	if x.login("43", "bob") != nil {
		t.Fatal("login racing a withdrawal created a session")
	}
	if x.sink.calls != 2 {
		t.Fatal("handoff did not run inside the race", x.sink.calls)
	}
	if relay.Err() == nil {
		t.Fatal("relay outlived the withdrawal")
	}
	if x.sessionsOf("43") != 0 {
		t.Fatal("session left")
	}
}

func TestWithdrawalRefusalsLeaveNoTrace(t *testing.T) {
	x := newAccessHarness(t)
	alice := x.login("42", "alice")
	// Root's site.json owns 42: refused before any deny or sign-out.
	if _, err := x.auth.withdrawAccess(context.Background(), "42", "42", false); !errors.Is(err, ErrOperatorOwned) {
		t.Fatal(err)
	}
	if !x.live(alice) || strings.Contains(x.file("administration.json"), "denied") {
		t.Fatal("refused withdrawal touched the administrator")
	}
	// Root admitted 43 between the read and the withdraw: the definite
	// refusal lifts the deny again.
	x.login("43", "bob")
	x.broker.refuse = ErrOperatorOwned
	if _, err := x.auth.withdrawAccess(context.Background(), "42", "43", false); !errors.Is(err, ErrOperatorOwned) {
		t.Fatal(err)
	}
	if strings.Contains(x.file("administration.json"), "denied") {
		t.Fatal("deny left after a definite refusal")
	}
	x.broker.refuse = nil
	// A never-bound admission leaves nothing, not even a deny.
	if _, err := x.auth.admitAccess(context.Background(), "42", "44"); err != nil {
		t.Fatal(err)
	}
	row, err := x.auth.withdrawAccess(context.Background(), "42", "44", false)
	if err != nil || row.State != "removed" || strings.Contains(x.file("administration.json"), "denied") {
		t.Fatal(row, err)
	}
	// An organisation is not a person.
	if _, err = x.auth.admitAccess(context.Background(), "42", "45"); err == nil {
		t.Fatal("admitted an organisation id")
	}
	// A non-administrator caller changes nothing.
	if _, err = x.auth.admitAccess(context.Background(), "43", "44"); !errors.Is(err, errAdminDenied) {
		t.Fatal(err)
	}
	x.broker.on = false
	if _, err = x.auth.admitAccess(context.Background(), "42", "44"); !errors.Is(err, ErrAccessDisabled) {
		t.Fatal(err)
	}
}

func accessPost(h http.Handler, c *http.Cookie, csrf, path, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest("POST", "https://host.test"+path, strings.NewReader(body))
	r.AddCookie(c)
	r.Header.Set("Origin", "https://host.test")
	r.Header.Set("X-Agent-Host-CSRF", csrf)
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestAccessBrowserAPI(t *testing.T) {
	x := newAccessHarness(t)
	alice := x.login("42", "alice")
	csrf := extractCSRF(t, request(x.h, "GET", "/auth/session", alice).Body.String())
	bob := x.login("43", "bob")
	bobCSRF := extractCSRF(t, request(x.h, "GET", "/auth/session", bob).Body.String())
	if w := accessPost(x.h, bob, bobCSRF, accessPath+"/remove", `{"id":"43"}`); w.Code != 403 {
		t.Fatal("non-administrator withdrew", w.Code)
	}
	if w := accessPost(x.h, alice, "wrong", accessPath+"/remove", `{"id":"43"}`); w.Code != 403 || !x.live(bob) {
		t.Fatal("CSRF bypass", w.Code)
	}
	w := accessPost(x.h, alice, csrf, accessPath+"/lookup", `{"login":"carol"}`)
	var found struct{ ID, Login string }
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &found) != nil || found.ID != "44" {
		t.Fatal(w.Code, w.Body.String())
	}
	if w = accessPost(x.h, alice, csrf, accessPath+"/lookup", `{"login":"acme"}`); w.Code != 409 || !strings.Contains(w.Body.String(), "github_not_user") {
		t.Fatal("organisation", w.Code, w.Body.String())
	}
	if w = accessPost(x.h, alice, csrf, accessPath+"/remove", `{"id":"42"}`); w.Code != 409 || !strings.Contains(w.Body.String(), "operator_owned") {
		t.Fatal(w.Code, w.Body.String())
	}
	x.broker.lose = true
	if w = accessPost(x.h, alice, csrf, accessPath+"/remove", `{"id":"43"}`); w.Code != 503 || !strings.Contains(w.Body.String(), "outcome_uncertain") {
		t.Fatal("uncertain withdrawal shown as", w.Code, w.Body.String())
	}
	if x.live(bob) {
		t.Fatal("uncertain withdrawal left the session")
	}
	if w = accessPost(x.h, alice, csrf, accessPath+"/remove", `{"id":"43"}`); w.Code != 200 || !strings.Contains(w.Body.String(), `"state":"withdrawn"`) {
		t.Fatal("explicit repeat", w.Code, w.Body.String())
	}
	if w = accessPost(x.h, alice, csrf, accessPath+"/add", `{"id":"44","login":"carol"}`); w.Code != 400 {
		t.Fatal("extra field", w.Code)
	}
	list := request(x.h, "GET", accessPath, alice)
	if list.Code != 200 || !strings.Contains(list.Body.String(), `"runtime_admission":true`) {
		t.Fatal(list.Code, list.Body.String())
	}
	// Root's control socket has the same rules.
	if _, err := x.auth.AdminControl(context.Background(), []byte(`{"operation":"access_remove","subject":"42"}`)); AdminControlError(err) != "operator_owned" {
		t.Fatal(err)
	}
	b, err := x.auth.AdminControl(context.Background(), []byte(`{"operation":"access_add","subject":"43"}`))
	if err != nil || !strings.Contains(string(b), `"state":"joined"`) {
		t.Fatal(string(b), err)
	}
	if b, err = x.auth.AdminControl(context.Background(), []byte(`{"operation":"show"}`)); err != nil || strings.Contains(string(b), "denied") {
		t.Fatal(string(b), err)
	}
}

// Last-seen comes from live sessions only: an ended or capped session, even a
// recently used one, says nothing, and the newest renewal wins.
func TestRootAccessListShowsMigrationEvidenceNotAddresses(t *testing.T) {
	x := newAccessHarness(t)
	cookie := x.login("42", "fictional")
	x.broker.operator = map[string]bool{"42": true, "43": true, "44": true, "45": true}
	x.auth.cfg.PreferredEmailDomains = []string{"team.example.invalid"}
	x.auth.oidcMigration = map[string]string{
		"old@team.example.invalid":    "42", // a stored address wins
		"second@team.example.invalid": "43", // no previous record
		"third@team.example.invalid":  "44", // proof was recorded, then cleared
		workerEmail:                   "45", // already stored for a different account
	}
	for _, proof := range []string{workerEmail, "former@team.example.invalid", ""} {
		id := "44"
		if proof == workerEmail {
			id = "42"
		}
		if err := x.auth.rememberVerifiedEmail(id, proof); err != nil {
			t.Fatal(err)
		}
	}
	const command = `{"operation":"access_list"}`
	read := func(want map[string]emailMigrationView) {
		t.Helper()
		b, err := x.auth.AdminControl(context.Background(), []byte(command))
		if err != nil || bytes.Contains(b, []byte("@")) || bytes.Contains(b, []byte("team.example.invalid")) {
			t.Fatalf("root access list leaked email or failed: %s %v", b, err)
		}
		var reply OperatorAccessListReply
		if err := json.Unmarshal(b, &reply); err != nil || len(reply.Entries) != len(want) {
			t.Fatalf("invalid access list: %s %v", b, err)
		}
		for _, e := range reply.Entries {
			expected, ok := want[e.ID]
			if !ok || e.EmailMigration != expected {
				t.Fatalf("subject %s: got %+v, want %+v", e.ID, e.EmailMigration, expected)
			}
		}
	}
	read(map[string]emailMigrationView{
		"42": {"verified", true, "ignored"},
		"43": {"none", false, "fallback"},
		"44": {"cleared", false, "ignored"},
		"45": {"none", false, "ignored"},
	})
	if w := request(x.h, "GET", accessPath, cookie); w.Code != 200 || strings.Contains(w.Body.String(), "email_migration") {
		t.Fatalf("unexpected browser access list: %d %s", w.Code, w.Body)
	}
	x.auth.oidcFault = true
	read(map[string]emailMigrationView{
		"42": {"unavailable", false, "unavailable"},
		"43": {"unavailable", false, "unavailable"},
		"44": {"unavailable", false, "unavailable"},
		"45": {"unavailable", false, "unavailable"},
	})
}

func TestAccessListLastSeen(t *testing.T) {
	x := newAccessHarness(t)
	alice := x.login("42", "alice")
	now := time.Date(2026, 10, 24, 9, 0, 0, 0, time.UTC)
	day := 24 * time.Hour
	bob := Identity{Provider: "github", Subject: "43", Username: "bob"}
	x.auth.mu.Lock()
	x.auth.sessions["older"] = session{identity: bob, created: now.Add(-30 * day), idle: now.Add(-20*day + sessionIdle), absolute: now.Add(300 * day)}
	x.auth.sessions["newer"] = session{identity: bob, created: now.Add(-30 * day), idle: now.Add(-2*day + sessionIdle), absolute: now.Add(300 * day)}
	x.auth.sessions["ended"] = session{identity: bob, created: now.Add(-time.Hour), idle: now.Add(-time.Hour + sessionIdle), absolute: now.Add(-time.Minute)}
	// A capped idle deadline no longer moves with use: it says nothing.
	x.auth.sessions["capped"] = session{identity: bob, created: now.Add(-276 * day), idle: now.Add(89 * day), absolute: now.Add(89 * day)}
	// One renewed just short of the cap stalls there: renewal needs a full
	// day's move, so it says nothing either.
	x.auth.sessions["stalled"] = session{identity: bob, created: now.Add(-300 * day), idle: now.Add(-time.Hour + sessionIdle), absolute: now.Add(-time.Hour + sessionIdle + 12*time.Hour)}
	x.auth.mu.Unlock()
	w := request(x.h, "GET", accessPath, alice)
	var view struct {
		Entries []struct {
			ID       string  `json:"id"`
			LastSeen *string `json:"last_seen"`
		} `json:"entries"`
	}
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &view) != nil {
		t.Fatal(w.Code, w.Body.String())
	}
	seen := map[string]string{}
	for _, e := range view.Entries {
		if e.LastSeen != nil {
			seen[e.ID] = *e.LastSeen
		}
	}
	if seen["42"] != "2026-10-24T09:00:00Z" || seen["43"] != "2026-10-22T09:00:00Z" {
		t.Fatal(seen)
	}
}

// The list names operator rows, which the broker keeps no login for, from
// the users API; a broker hint is kept as recorded, and an id the API cannot
// resolve stays nameless rather than failing the list.
func TestAccessListResolvesMissingLogins(t *testing.T) {
	x := newAccessHarness(t)
	x.auth.mu.Lock()
	if e := x.auth.setDenyLocked("99", true); e != nil {
		t.Fatal(e)
	}
	x.auth.mu.Unlock()
	view, err := x.auth.accessList(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]string{}
	for _, e := range view.Entries {
		got[e.ID] = e.LoginHint
	}
	if got["42"] != "alice" || got["43"] != "hint" || got["99"] != "" {
		t.Fatal(got)
	}
	if _, ok := got["99"]; !ok {
		t.Fatal("deny-only row missing", got)
	}
}

// The sign-in receipt is an administrator's fact about the site's own
// defaults: it rides on the access list rows and nowhere person-side, not
// even on the person's own reads.
func TestAccessListCarriesReceiptOnlyForAdministrators(t *testing.T) {
	x := newAccessHarness(t)
	alice := x.login("42", "alice")
	bob := x.login("43", "bob")
	receipt := onboardingReceipt{At: "2026-10-24T09:00:00Z", Mode: "auto", Defaults: []receiptDefault{{"acme/team", "queued"}, {"acme/secret-infra", "no_access"}}, AIKey: "failed"}
	if e := x.auth.recordReceipt("43", receipt); e != nil {
		t.Fatal(e)
	}
	w := request(x.h, "GET", accessPath, alice)
	var view struct {
		Entries []struct {
			ID         string             `json:"id"`
			Onboarding *onboardingReceipt `json:"onboarding"`
		} `json:"entries"`
	}
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &view) != nil {
		t.Fatal(w.Code, w.Body.String())
	}
	for _, e := range view.Entries {
		if (e.Onboarding != nil) != (e.ID == "43") || e.ID == "43" && (e.Onboarding.AIKey != "failed" || len(e.Onboarding.Defaults) != 2 || e.Onboarding.Defaults[1] != receipt.Defaults[1]) {
			t.Fatalf("%s: %+v", e.ID, e.Onboarding)
		}
	}
	for _, path := range []string{"/auth/session", "/api/v1/server", "/api/v1/onboarding/site", accessPath, "/api/v1/server/administration", "/api/v1/server/onboarding", "/api/v1/server/storage"} {
		got := request(x.h, "GET", path, bob)
		for _, leak := range []string{"secret-infra", "no_access", "onboarding_receipts", `"ai_key"`, `"failed"`} {
			if strings.Contains(got.Body.String(), leak) {
				t.Fatalf("%s showed %s to the person: %s", path, leak, got.Body.String())
			}
		}
	}
}

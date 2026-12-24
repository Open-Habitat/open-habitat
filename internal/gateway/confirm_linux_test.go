//go:build linux

package gateway

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

type confirmRefusal struct {
	Error struct {
		Code    string `json:"code"`
		Details struct {
			SignIn  string `json:"sign_in"`
			Purpose string `json:"purpose"`
		} `json:"details"`
	} `json:"error"`
}

func refusalOf(w *httptest.ResponseRecorder) confirmRefusal {
	var r confirmRefusal
	_ = json.Unmarshal(w.Body.Bytes(), &r)
	return r
}

// githubAdmin is a GitHub installation with alice (42) signed in as an
// administrator; write sends one administrator request from her browser.
type githubAdmin struct {
	t        *testing.T
	h        http.Handler
	a        *Auth
	p        *fakeProvider
	s        *fakeSink
	now      *time.Time
	cookie   *http.Cookie
	csrf     string
	sameSite bool
}

func newGitHubAdmin(t *testing.T) *githubAdmin {
	t.Helper()
	h, a, p, s, now := fixture(t)
	state, flow := start(t, h)
	cookie := callback(h, state, flow).Result().Cookies()[1]
	a.mu.Lock()
	a.settings.Administrators = []string{"42"}
	a.mu.Unlock()
	g := &githubAdmin{t: t, h: h, a: a, p: p, s: s, now: now, cookie: cookie}
	w := request(h, "GET", "/auth/session", cookie)
	var current struct {
		CSRF string `json:"csrf"`
	}
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &current) != nil {
		t.Fatalf("session: %d %s", w.Code, w.Body.String())
	}
	g.csrf = current.CSRF
	return g
}

func (g *githubAdmin) write(method, path, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "https://host.test"+path, strings.NewReader(body))
	r.AddCookie(g.cookie)
	r.Header.Set("Origin", "https://host.test")
	r.Header.Set("X-Agent-Host-CSRF", g.csrf)
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	g.h.ServeHTTP(w, r)
	return w
}

// confirmStart begins a GitHub confirmation from the person's own page and
// returns the flow's state and cookie.
func (g *githubAdmin) confirmStart(returnTo string, sameSite bool) (string, *http.Cookie, *httptest.ResponseRecorder) {
	g.t.Helper()
	r := httptest.NewRequest("GET", "https://host.test/auth/github/start?"+url.Values{"return_to": {returnTo}, "confirm": {"1"}}.Encode(), nil)
	r.AddCookie(g.cookie)
	if sameSite {
		r.Header.Set("Sec-Fetch-Site", "same-origin")
	}
	w := httptest.NewRecorder()
	g.h.ServeHTTP(w, r)
	if w.Code != 302 {
		g.t.Fatalf("confirm start: %d %s", w.Code, w.Body.String())
	}
	u, _ := url.Parse(w.Header().Get("Location"))
	return u.Query().Get("state"), w.Result().Cookies()[0], w
}

func (g *githubAdmin) confirmCallback(state string, flow *http.Cookie, query string) *httptest.ResponseRecorder {
	return request(g.h, "GET", "/auth/github/callback?state="+url.QueryEscape(state)+"&"+query, flow, g.cookie)
}

// Every administrator route that writes refuses a session whose sign-in is
// older than the window, with the sign-in that clears it, and lets a fresh
// one through to its handler. The list comes from the registered routes,
// so a new administrator route is held to the same rule.
func TestEveryAdministratorWriteNeedsARecentSignIn(t *testing.T) {
	check := func(t *testing.T, a *Auth, method string, send func(path string) *httptest.ResponseRecorder, advance func(time.Duration)) {
		t.Helper()
		routes := a.administratorRoutes()
		if len(routes) < 20 {
			t.Fatalf("only %d administrator routes", len(routes))
		}
		for _, route := range routes {
			if w := send(route.path); codeOf(w) == "reauthentication_required" {
				t.Errorf("%s right after sign-in: %d %s", route.path, w.Code, w.Body.String())
			}
		}
		advance(adminConfirmWindow - time.Second)
		for _, route := range routes {
			if w := send(route.path); codeOf(w) == "reauthentication_required" {
				t.Errorf("%s inside the window: %d %s", route.path, w.Code, w.Body.String())
			}
		}
		advance(time.Second)
		for _, route := range routes {
			w := send(route.path)
			got := refusalOf(w)
			if adminReadPath(route.path) {
				if got.Error.Code == "reauthentication_required" {
					t.Errorf("%s changes nothing but asked for a sign-in", route.path)
				}
				continue
			}
			if w.Code != 403 || got.Error.Code != "reauthentication_required" || got.Error.Details.SignIn != method || got.Error.Details.Purpose != route.path {
				t.Errorf("%s after the window: %d %s", route.path, w.Code, w.Body.String())
			}
			if !a.adminWritePath(route.path) {
				t.Errorf("%s is not a confirmation purpose", route.path)
			}
		}
	}

	t.Run("github", func(t *testing.T) {
		g := newGitHubAdmin(t)
		check(t, g.a, "github", func(path string) *httptest.ResponseRecorder { return g.write("POST", path, `{}`) }, func(d time.Duration) { *g.now = g.now.Add(d) })
		// A rule's preview changes nothing; saving the same rule does.
		if w := g.write("POST", adminSiteRulesPreview, `{}`); codeOf(w) == "reauthentication_required" {
			t.Fatalf("rule preview: %d %s", w.Code, w.Body.String())
		}
		if w := g.write("PUT", adminSiteRulesPath, `{}`); codeOf(w) != "reauthentication_required" {
			t.Fatalf("rule change: %d %s", w.Code, w.Body.String())
		}
		// Reads stay open, and a refusal the handler owns stays its own:
		// a missing CSRF token or a person who is no administrator is not
		// told to sign in again.
		if w := request(g.h, "GET", accessPath, g.cookie); codeOf(w) == "reauthentication_required" {
			t.Fatalf("access list read: %d %s", w.Code, w.Body.String())
		}
		r := httptest.NewRequest("POST", "https://host.test"+accessPath+"/remove", strings.NewReader(`{}`))
		r.AddCookie(g.cookie)
		r.Header.Set("Origin", "https://host.test")
		w := httptest.NewRecorder()
		g.h.ServeHTTP(w, r)
		if codeOf(w) != "csrf_denied" {
			t.Fatalf("write without CSRF: %d %s", w.Code, w.Body.String())
		}
		g.a.mu.Lock()
		g.a.settings.Administrators = nil
		g.a.mu.Unlock()
		if w := g.write("POST", accessPath+"/remove", `{"id":"43"}`); codeOf(w) != "admin_required" {
			t.Fatalf("write by a person who is no administrator: %d %s", w.Code, w.Body.String())
		}
		if g.a.adminWritePath("/api/v1/workspaces") || g.a.adminWritePath(accessPath+"/lookup") {
			t.Fatal("a route that is no administrator write is a confirmation purpose")
		}
	})

	t.Run("local", func(t *testing.T) {
		x := newLocalHarness(t)
		b, _, _ := x.owner(true)
		check(t, x.a, "passkey", func(path string) *httptest.ResponseRecorder { return b.post(path, map[string]any{}) }, x.advance)
	})
}

// The window belongs to the session: the person's other session, and a
// session a device link made from a fresh one, prove nothing of their own.
// A restart keeps each session's confirmation as it was.
func TestConfirmationBelongsToTheSession(t *testing.T) {
	x := newLocalHarness(t)
	b, d, _ := x.owner(true)
	other := x.browser()
	if w := other.signIn(d, tamper{}); w.Code != 204 || !other.signedIn() {
		t.Fatalf("second sign-in: %d", w.Code)
	}
	linked := b.link()
	if w := linked.post(accessPath+"/forget", map[string]any{}); codeOf(w) != "reauthentication_required" {
		t.Fatalf("link session of a fresh sign-in: %d %s", w.Code, w.Body.String())
	}
	x.advance(adminConfirmWindow)
	if w := linked.confirm(d, accessPath+"/forget", tamper{}); w.Code != 200 {
		t.Fatalf("link session confirms with the person's passkey: %d %s", w.Code, w.Body.String())
	}
	for _, s := range []*testBrowser{b, other} {
		if w := s.post(accessPath+"/forget", map[string]any{}); codeOf(w) != "reauthentication_required" {
			t.Fatalf("another session after one confirmed: %d %s", w.Code, w.Body.String())
		}
	}
	x.start()
	if w := linked.post(accessPath+"/forget", map[string]any{}); codeOf(w) != "invalid_request" {
		t.Fatalf("confirmed session after a restart: %d %s", w.Code, w.Body.String())
	}
	if w := b.post(accessPath+"/forget", map[string]any{}); codeOf(w) != "reauthentication_required" {
		t.Fatalf("stale session after a restart: %d %s", w.Code, w.Body.String())
	}
}

// confirm makes a passkey confirmation for purpose in the browser's session.
func (b *testBrowser) confirm(d *passkeyDevice, purpose string, tw tamper) *httptest.ResponseRecorder {
	b.x.t.Helper()
	id, options := b.begin(confirmBeginPath, map[string]any{"purpose": purpose})
	return b.post(confirmFinishPath, map[string]any{"ceremony": id, "credential": d.get(b.x.t, options, tw)})
}

func TestPasskeyConfirmationOpensTheWindow(t *testing.T) {
	x := newLocalHarness(t)
	b, d, _ := x.owner(true)
	x.advance(adminConfirmWindow)
	purpose := accessPath + "/forget"
	if w := b.post(purpose, map[string]any{}); codeOf(w) != "reauthentication_required" {
		t.Fatalf("stale write: %d %s", w.Code, w.Body.String())
	}
	// Only an administrator write is a purpose.
	for _, p := range []string{"/api/v1/workspaces", accessPath + "/lookup", "/api/v1/server/access/nowhere", ""} {
		if w := b.post(confirmBeginPath, map[string]any{"purpose": p}); w.Code != 400 {
			t.Fatalf("confirmation for %s: %d %s", p, w.Code, w.Body.String())
		}
	}
	// Another person's passkey, or one answered wrong, opens nothing.
	if w := b.confirm(newDevice(t, true), purpose, tamper{}); w.Code != 403 || codeOf(w) != "passkey_rejected" {
		t.Fatalf("unknown passkey: %d %s", w.Code, w.Body.String())
	}
	if w := b.confirm(d, purpose, tamper{badSig: true}); w.Code != 403 {
		t.Fatalf("bad signature: %d %s", w.Code, w.Body.String())
	}
	if w := b.post(purpose, map[string]any{}); codeOf(w) != "reauthentication_required" {
		t.Fatalf("write after refused confirmations: %d %s", w.Code, w.Body.String())
	}
	// A ceremony another browser began is not this session's.
	other := x.browser()
	if w := other.signIn(d, tamper{}); w.Code != 204 || !other.signedIn() {
		t.Fatalf("second sign-in: %d", w.Code)
	}
	id, options := other.begin(confirmBeginPath, map[string]any{"purpose": purpose})
	answer := map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{})}
	b.cookies[passkeyFlowCookie] = other.cookies[passkeyFlowCookie]
	if w := b.post(confirmFinishPath, answer); w.Code != 403 {
		t.Fatalf("another session's ceremony: %d %s", w.Code, w.Body.String())
	}
	// A ceremony answered too late is refused, and nothing changed.
	id, options = b.begin(confirmBeginPath, map[string]any{"purpose": purpose})
	answer = map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{})}
	x.advance(ceremonyLifetime)
	if w := b.post(confirmFinishPath, answer); w.Code != 403 || codeOf(w) != "passkey_challenge_unavailable" {
		t.Fatalf("late answer: %d %s", w.Code, w.Body.String())
	}
	if w := b.post(purpose, map[string]any{}); codeOf(w) != "reauthentication_required" {
		t.Fatalf("write after a late answer: %d %s", w.Code, w.Body.String())
	}
	w := b.confirm(d, purpose, tamper{})
	if w.Code != 200 || text(decode(t, w)["verified_until"]) != x.now.Add(adminConfirmWindow).Format("2006-01-02T15:04:05Z") {
		t.Fatalf("confirmation: %d %s", w.Code, w.Body.String())
	}
	// The window covers every administrator write, not only the one it
	// was begun for, and closes again after ten minutes.
	for _, p := range []string{purpose, accessPath + "/role"} {
		if w := b.post(p, map[string]any{}); codeOf(w) != "invalid_request" {
			t.Fatalf("%s after confirming: %d %s", p, w.Code, w.Body.String())
		}
	}
	x.advance(adminConfirmWindow)
	if w := b.post(purpose, map[string]any{}); codeOf(w) != "reauthentication_required" {
		t.Fatalf("write after the window: %d %s", w.Code, w.Body.String())
	}
}

func TestGitHubConfirmationKeepsTheSession(t *testing.T) {
	g := newGitHubAdmin(t)
	enableTestAudit(t, g.a)
	*g.now = g.now.Add(adminConfirmWindow)
	removal := accessPath + "/remove"
	if w := g.write("POST", removal, `{"id":"43"}`); codeOf(w) != "reauthentication_required" {
		t.Fatalf("stale write: %d %s", w.Code, w.Body.String())
	}
	deliveries := g.s.calls
	sessions := func() int {
		g.a.mu.Lock()
		defer g.a.mu.Unlock()
		return len(g.a.sessions)
	}
	before := sessions()

	t.Run("another account", func(t *testing.T) {
		g.p.id, g.p.login = "43", "bob"
		defer func() { g.p.id, g.p.login = "42", "alice" }()
		state, flow, _ := g.confirmStart("/settings/users", true)
		w := g.confirmCallback(state, flow, "code=synthetic-code")
		if w.Code != 303 || w.Header().Get("Location") != "/settings/users?account=bob&confirmation=wrong_account" {
			t.Fatalf("other account: %d %q", w.Code, w.Header().Get("Location"))
		}
		for _, c := range w.Result().Cookies() {
			if c.Name == cookieName {
				t.Fatal("the session cookie changed")
			}
		}
		if g.s.calls != deliveries || sessions() != before {
			t.Fatal("another account's sign-in made a session or handed off a token")
		}
		if w := request(g.h, "GET", "/auth/session", g.cookie); w.Code != 200 {
			t.Fatalf("the session ended: %d", w.Code)
		}
		if w := g.write("POST", removal, `{"id":"43"}`); codeOf(w) != "reauthentication_required" {
			t.Fatalf("write after another account: %d %s", w.Code, w.Body.String())
		}
	})

	t.Run("cancelled at GitHub", func(t *testing.T) {
		state, flow, _ := g.confirmStart("/settings/users", true)
		w := g.confirmCallback(state, flow, "error=access_denied")
		if w.Code != 303 || w.Header().Get("Location") != "/settings/users?confirmation=cancelled" {
			t.Fatalf("cancel: %d %q", w.Code, w.Header().Get("Location"))
		}
		if w := g.write("POST", removal, `{"id":"43"}`); codeOf(w) != "reauthentication_required" {
			t.Fatalf("write after a cancel: %d", w.Code)
		}
	})

	t.Run("back too late", func(t *testing.T) {
		state, flow, _ := g.confirmStart("/settings/users", true)
		*g.now = g.now.Add(5 * time.Minute)
		w := g.confirmCallback(state, flow, "code=synthetic-code")
		if w.Code != 303 || w.Header().Get("Location") != "/settings/users?confirmation=expired" {
			t.Fatalf("late: %d %q", w.Code, w.Header().Get("Location"))
		}
		if w := g.write("POST", removal, `{"id":"43"}`); codeOf(w) != "reauthentication_required" {
			t.Fatalf("write after a late return: %d", w.Code)
		}
	})

	t.Run("from another site", func(t *testing.T) {
		// Without the person's own page behind it, a start is an ordinary
		// sign-in, never a confirmation of this session.
		_, _, w := g.confirmStart("/settings/users", false)
		g.a.mu.Lock()
		defer g.a.mu.Unlock()
		for _, p := range g.a.pending {
			if p.confirm != "" {
				t.Fatalf("cross-site start became a confirmation: %q", w.Header().Get("Location"))
			}
		}
	})

	state, flow, w := g.confirmStart("/settings/users", true)
	if loc := w.Header().Get("Location"); !strings.HasPrefix(loc, "https://github.com/") {
		t.Fatalf("authorization: %q", loc)
	}
	w = g.confirmCallback(state, flow, "code=synthetic-code")
	if w.Code != 303 || w.Header().Get("Location") != "/settings/users?confirmation=confirmed" {
		t.Fatalf("confirm: %d %q %s", w.Code, w.Header().Get("Location"), w.Body.String())
	}
	if g.s.calls != deliveries || sessions() != before {
		t.Fatal("a confirmation made a session or handed off a token")
	}
	if w := g.write("POST", removal, `{"id":"43"}`); codeOf(w) == "reauthentication_required" {
		t.Fatalf("write after confirming: %d %s", w.Code, w.Body.String())
	}
	*g.now = g.now.Add(adminConfirmWindow)
	if w := g.write("POST", removal, `{"id":"43"}`); codeOf(w) != "reauthentication_required" {
		t.Fatalf("write after the window: %d %s", w.Code, w.Body.String())
	}
	// The security record says what each confirmation was, for whom,
	// although every one of them sent the browser back with a 303.
	var outcomes []string
	for _, e := range auditReport(t, g.a).Events {
		if e.Action != "confirm" {
			continue
		}
		if e.Subject == "" {
			t.Fatalf("confirmation recorded for nobody: %+v", e)
		}
		outcomes = append(outcomes, e.Reason+":"+e.Outcome)
	}
	want := "confirmation_wrong_account:rejected confirmation_cancelled:rejected confirmation_expired:rejected confirmation_confirmed:accepted"
	if strings.Join(outcomes, " ") != want {
		t.Fatalf("recorded confirmations %v, want %s", outcomes, want)
	}
}

// GitHub's account picker is asked for on a confirmation only.
func TestGitHubConfirmationAsksWhichAccount(t *testing.T) {
	p := GitHubProvider{ClientID: "fixture", CallbackURL: "https://host.test/auth/github/callback"}
	plain, _ := url.Parse(p.AuthorizationURL("s", "c", nil))
	chosen, _ := url.Parse(p.AuthorizationURLChoosingAccount("s", "c"))
	if plain.Query().Has("prompt") || chosen.Query().Get("prompt") != "select_account" || chosen.Query().Get("scope") != plain.Query().Get("scope") || chosen.Query().Get("state") != "s" {
		t.Fatalf("plain %q, choosing %q", plain, chosen)
	}
}

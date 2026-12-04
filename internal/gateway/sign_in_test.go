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
)

const signInOwner = "local:abcdefghijklmnopqrstuvwxyz"

// localSite is a gateway whose installation signs people in locally (ADR
// 0041): no OAuth app and no provider. owner is the cookie of a local
// administrator's session, which nothing can make through a route before
// passkeys exist, so the test places it.
func localSite(t *testing.T) (h http.Handler, a *Auth, owner *http.Cookie, csrf string) {
	t.Helper()
	now := time.Date(2026, 12, 4, 0, 0, 0, 0, time.UTC)
	a, e := NewAuth(OAuthConfig{SignIn: "local", Origin: "https://host.test"}, AuthOptions{Sink: &fakeSink{}, Broker: newFakeBroker(), Now: func() time.Time { return now }})
	if e != nil {
		t.Fatal(e)
	}
	secret := strings.Repeat("L", 43)
	a.mu.Lock()
	a.settings.Administrators = []string{signInOwner}
	a.sessions[a.cookieKey(secret)] = session{identity: Identity{Provider: "local", Subject: signInOwner, UID: 1001, Username: "owner", Socket: "/run/open-habitat/users/owner/daemon.sock"}, csrf: "owner-csrf", method: "link", idle: now.Add(time.Hour), absolute: now.Add(time.Hour)}
	a.mu.Unlock()
	return NewWithAuth("", a), a, &http.Cookie{Name: cookieName, Value: secret}, "owner-csrf"
}

// The sign-in source decides how the gateway starts. A local installation
// takes no OAuth app, from its configuration or its caller, and needs a DNS
// name; a GitHub installation needs its app exactly as before, whether its
// configuration names the source or was written before the field existed.
func TestSignInSourceConfiguration(t *testing.T) {
	provider := &fakeProvider{}
	github := OAuthConfig{ClientID: "fixture", ClientSecret: "fixture", Origin: "https://host.test", CallbackURL: "https://host.test/auth/github/callback"}
	with := func(c OAuthConfig, change func(*OAuthConfig)) OAuthConfig { change(&c); return c }
	for _, tt := range []struct {
		name     string
		cfg      OAuthConfig
		provider Provider
		ok       bool
	}{
		{"github, source omitted", github, provider, true},
		{"github, source named", with(github, func(c *OAuthConfig) { c.SignIn = "github" }), provider, true},
		{"github on an address", with(github, func(c *OAuthConfig) {
			c.Origin, c.CallbackURL = "https://192.0.2.1", "https://192.0.2.1/auth/github/callback"
		}), provider, true},
		{"github without a provider", github, nil, false},
		{"github without a client id", with(github, func(c *OAuthConfig) { c.ClientID = "" }), provider, false},
		{"github without a secret", with(github, func(c *OAuthConfig) { c.ClientSecret = "" }), provider, false},
		{"github without a callback", with(github, func(c *OAuthConfig) { c.CallbackURL = "" }), provider, false},
		{"github named without an app", OAuthConfig{SignIn: "github", Origin: "https://host.test"}, nil, false},
		{"source omitted without an app", OAuthConfig{Origin: "https://host.test"}, nil, false},
		{"local", OAuthConfig{SignIn: "local", Origin: "https://host.test"}, nil, true},
		{"local on a port", OAuthConfig{SignIn: "local", Origin: "https://host.test:8443"}, nil, true},
		{"local on one label", OAuthConfig{SignIn: "local", Origin: "https://habitat"}, nil, true},
		{"local with a provider", OAuthConfig{SignIn: "local", Origin: "https://host.test"}, provider, false},
		{"local with a client id", OAuthConfig{SignIn: "local", Origin: "https://host.test", ClientID: "fixture"}, nil, false},
		{"local with a secret", OAuthConfig{SignIn: "local", Origin: "https://host.test", ClientSecret: "fixture"}, nil, false},
		{"local with a callback", OAuthConfig{SignIn: "local", Origin: "https://host.test", CallbackURL: "https://host.test/auth/github/callback"}, nil, false},
		{"local with the whole app", with(github, func(c *OAuthConfig) { c.SignIn = "local" }), provider, false},
		{"local on IPv4", OAuthConfig{SignIn: "local", Origin: "https://192.0.2.1"}, nil, false},
		{"local on IPv4 and a port", OAuthConfig{SignIn: "local", Origin: "https://192.0.2.1:8443"}, nil, false},
		{"local on IPv6", OAuthConfig{SignIn: "local", Origin: "https://[2001:db8::1]"}, nil, false},
		{"local on a short address", OAuthConfig{SignIn: "local", Origin: "https://127.1"}, nil, false},
		{"local on a hexadecimal address", OAuthConfig{SignIn: "local", Origin: "https://0x7f.1"}, nil, false},
		{"local on a numeric last label", OAuthConfig{SignIn: "local", Origin: "https://habitat.example.123"}, nil, false},
		{"local on a rooted address", OAuthConfig{SignIn: "local", Origin: "https://192.0.2.1."}, nil, false},
		{"local on an address with an ideographic full stop", OAuthConfig{SignIn: "local", Origin: "https://192.0.2.1\u3002"}, nil, false},
		{"local on an address in fullwidth digits", OAuthConfig{SignIn: "local", Origin: "https://\uff11\uff19\uff12.\uff10.\uff12.\uff11"}, nil, false},
		{"local on a name in its ASCII form", OAuthConfig{SignIn: "local", Origin: "https://xn--exmple-cua.org"}, nil, true},
		{"unknown source", OAuthConfig{SignIn: "oidc", Origin: "https://host.test"}, nil, false},
		{"unknown source with an app", with(github, func(c *OAuthConfig) { c.SignIn = "Local" }), provider, false},
	} {
		_, e := NewAuth(tt.cfg, AuthOptions{Provider: tt.provider, Sink: &fakeSink{}, Broker: newFakeBroker()})
		if (e == nil) != tt.ok {
			t.Errorf("%s: started=%v, want %v (%v)", tt.name, e == nil, tt.ok, e)
		}
	}
	if _, e := NewAuth(OAuthConfig{SignIn: "local", Origin: "https://host.test"}, AuthOptions{Broker: newFakeBroker()}); e == nil {
		t.Error("local started without a sink")
	}
}

func TestAddressHost(t *testing.T) {
	for host, want := range map[string]bool{
		"192.0.2.1": true, "2001:db8::1": true, "::1": true, "127.1": true, "1": true, "0x7f.1": true, "0X7F": true, "0x": true,
		"example.123": true, "192.0.2.1.": true, "habitat.example.org": false, "habitat": false, "localhost": false,
		"1.example.org": false, "192.0.2.1\u3002": true, "\uff11\uff19\uff12.\uff10.\uff12.\uff11": true, "ex\u00e4mple.org": true, "xn--exmple-cua.org": false, "123.example": false, "0xg.example": false, "example.0xg": false, "example.1a": false, "": false, ".": false,
	} {
		if got := addressHost(host); got != want {
			t.Errorf("addressHost(%q) = %v, want %v", host, got, want)
		}
	}
}

// What exists only for a GitHub sign-in is absent on a local installation:
// each such route answers exactly as a path the gateway never had, for an
// administrator with a valid session and CSRF token as for anyone. A GitHub
// installation has every one of them.
func TestGitHubOnlyRoutesFollowTheSource(t *testing.T) {
	send := func(h http.Handler, method, path, body, csrf string, c *http.Cookie) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "https://host.test"+path, strings.NewReader(body))
		if c != nil {
			r.AddCookie(c)
		}
		if method == "POST" {
			r.Header.Set("Origin", "https://host.test")
			r.Header.Set("X-Agent-Host-CSRF", csrf)
			r.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	routes := []struct{ method, path, body, never string }{
		{"GET", "/auth/github/start", "", "/auth/never"},
		{"GET", "/auth/github/start?return_to=%2Fsettings&reconnect=1", "", "/auth/never"},
		{"GET", "/auth/github/callback?state=synthetic-state&code=synthetic-code", "", "/auth/never"},
		{"POST", accessPath + "/lookup", `{"login":"carol"}`, accessPath + "/never"},
		{"POST", accessPath + "/add", `{"id":"44"}`, accessPath + "/never"},
		{"POST", accessPath + "/teams/add", `{"team":"acme/core"}`, accessPath + "/never"},
		{"POST", accessPath + "/teams/remove", `{"org_id":"7","slug":"core"}`, accessPath + "/never"},
		{"GET", "/api/v1/account/github/disconnect", "", "/api/v1/account/github/never"},
		{"POST", "/api/v1/account/github/disconnect", `{}`, "/api/v1/account/github/never"},
	}

	local, _, owner, csrf := localSite(t)
	for _, c := range []*http.Cookie{nil, owner} {
		for _, r := range routes {
			got, never := send(local, r.method, r.path, r.body, csrf, c), send(local, r.method, r.never, r.body, csrf, c)
			if got.Code != never.Code || got.Body.String() != never.Body.String() || got.Code != 404 && got.Code != 501 {
				t.Errorf("local %s %s (session %v): %d %s, a path that never existed: %d %s", r.method, r.path, c != nil, got.Code, got.Body.String(), never.Code, never.Body.String())
			}
			if len(got.Result().Cookies()) != 0 || got.Header().Get("Location") != "" {
				t.Errorf("local %s %s set a cookie or redirected", r.method, r.path)
			}
		}
	}
	// The rest of the gateway is there for a local person: the session, its
	// end, and the access routes that need no GitHub.
	if w := send(local, "GET", "/auth/session", "", "", nil); w.Code != 401 {
		t.Errorf("local /auth/session without a cookie: %d", w.Code)
	}
	var current struct {
		Subject string `json:"subject"`
		CSRF    string `json:"csrf"`
	}
	if w := send(local, "GET", "/auth/session", "", "", owner); w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &current) != nil || current.CSRF != csrf {
		t.Errorf("local /auth/session: %d %s", w.Code, w.Body.String())
	}
	for _, path := range []string{"/remove", "/role", "/forget", "/remove-person", "/cancel-removal"} {
		// An empty body is refused by the handler itself, which is there.
		if w := send(local, "POST", accessPath+path, `{}`, csrf, owner); w.Code != 400 || !strings.Contains(w.Body.String(), "invalid_request") {
			t.Errorf("local %s: %d %s", path, w.Code, w.Body.String())
		}
	}
	if w := send(local, "GET", accessPath, "", "", owner); w.Code == 404 || w.Code == 501 {
		t.Errorf("local access list is absent: %d", w.Code)
	}
	if w := send(local, "POST", "/auth/logout", "", csrf, owner); w.Code == 404 || w.Code == 501 {
		t.Errorf("local logout is absent: %d", w.Code)
	}

	github, _, provider, _, _ := fixture(t)
	if w := send(github, "GET", "/auth/github/start", "", "", nil); w.Code != 302 || provider.authorization == "" {
		t.Errorf("github start: %d", w.Code)
	}
	for _, r := range routes[2:] {
		got, never := send(github, r.method, r.path, r.body, "", nil), send(github, r.method, r.never, r.body, "", nil)
		if got.Code == never.Code && got.Body.String() == never.Body.String() {
			t.Errorf("github %s %s is absent: %d %s", r.method, r.path, got.Code, got.Body.String())
		}
	}
}

// The sign-in page reads the source before anyone has signed in.
func TestSiteSignInSource(t *testing.T) {
	local, _, _, _ := localSite(t)
	github, a, _, _, _ := fixture(t)
	read := func(h http.Handler) string {
		t.Helper()
		w := request(h, "GET", siteSignInPath)
		var reply map[string]any
		if w.Code != 200 || w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("Content-Type") != "application/json" || json.Unmarshal(w.Body.Bytes(), &reply) != nil || len(reply) != 2 || reply["schema_version"] != float64(1) {
			t.Fatalf("site sign-in: %d %s", w.Code, w.Body.String())
		}
		source, _ := reply["source"].(string)
		return source
	}
	if got := read(local); got != "local" {
		t.Errorf("local source: %q", got)
	}
	if got := read(github); got != "github" {
		t.Errorf("source omitted: %q", got)
	}
	a.cfg.SignIn = "github"
	if got := read(github); got != "github" {
		t.Errorf("source named: %q", got)
	}
	if w := request(github, "GET", siteSignInPath+"?x=1"); w.Code != 400 {
		t.Errorf("query accepted: %d", w.Code)
	}
	if w := request(github, "POST", siteSignInPath); w.Code != 405 {
		t.Errorf("write accepted: %d", w.Code)
	}
}

// Root's control socket offers no GitHub admission on a local installation:
// looking a login up and admitting a GitHub id are refused by name, before
// anything is asked of a provider that is not there. What acts on people
// who are already there still answers.
func TestRootControlOffersNoGitHubAdmissionOnALocalSite(t *testing.T) {
	_, a, _, _ := localSite(t)
	for _, payload := range []string{
		`{"operation":"access_lookup","login":"octocat"}`,
		`{"operation":"access_add","subject":"583231"}`,
	} {
		_, e := a.AdminControl(context.Background(), []byte(payload))
		if !errors.Is(e, ErrGitHubSignInAbsent) || AdminControlError(e) != "github_sign_in_absent" {
			t.Fatalf("%s: %v (%s)", payload, e, AdminControlError(e))
		}
	}
	// The rest is not refused for the source; this fixture's broker simply
	// has no access list to answer with.
	for _, payload := range []string{`{"operation":"access_list"}`, `{"operation":"access_remove","subject":"583231"}`, `{"operation":"access_cancel_removal","subject":"583231"}`} {
		if _, e := a.AdminControl(context.Background(), []byte(payload)); errors.Is(e, ErrGitHubSignInAbsent) {
			t.Fatalf("%s: %v", payload, e)
		}
	}
}

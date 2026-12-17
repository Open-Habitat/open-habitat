package gateway

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/subject"
	"github.com/open-habitat/open-habitat/internal/testoidc"
)

const oidcTestOrigin = "https://habitat.example.invalid"

type oidcBrokerFixture struct {
	accounts    map[string]BrokerRoute
	requests    []BrokerRequest
	epochChange bool
}

func (b *oidcBrokerFixture) Exchange(_ context.Context, req BrokerRequest) (BrokerReply, error) {
	b.requests = append(b.requests, req)
	route, ok := b.accounts[req.ID]
	created := false
	if !ok {
		if !subject.OIDC(req.ID) || req.Operation != "ensure" || req.Candidate != "oidc" {
			return BrokerReply{}, BrokerDenied
		}
		route = BrokerRoute{UID: 32005, Username: "new-member", Socket: "/run/open-habitat/users/new-member/daemon.sock"}
		b.accounts[req.ID] = route
		created = true
	}
	epoch := uint64(1)
	if b.epochChange && req.Operation == "authorize" {
		epoch++
	}
	return BrokerReply{Route: &route, Epoch: epoch, Generation: 1, Created: created}, nil
}
func (b *oidcBrokerFixture) ListBound(context.Context) ([]BoundUser, error) {
	var users []BoundUser
	for id, r := range b.accounts {
		users = append(users, BoundUser{ID: id, Username: r.Username})
	}
	return users, nil
}
func (b *oidcBrokerFixture) LookupBound(_ context.Context, id string) (bool, error) {
	_, ok := b.accounts[id]
	return ok, nil
}

func oidcTestAuth(t *testing.T, server *testoidc.Provider, b *oidcBrokerFixture, files string, migration map[string]string) (*Auth, *http.ServeMux) {
	t.Helper()
	cfg := OAuthConfig{Origin: oidcTestOrigin, SignIn: SignInOIDC, OIDC: &OIDCConfig{Issuer: server.Issuer, ClientID: testoidc.ClientID, ClientSecret: testoidc.ClientSecret, MigrationEmails: migration, OrganisationRestricted: true}}
	opts := AuthOptions{Broker: b, Sink: nopSink{}, Now: server.Now, Log: CallbackLogger(io.Discard), OIDCHTTPClient: server.Client()}
	if files != "" {
		opts.IdentityFile = filepath.Join(files, "sign-in-identities.json")
		opts.SessionFile = filepath.Join(files, "sessions.json")
		opts.AdminFile = filepath.Join(files, "administration.json")
		if _, err := os.Stat(opts.AdminFile); os.IsNotExist(err) {
			if err := os.WriteFile(opts.AdminFile, []byte(`{"version":1,"name":"Synthetic host","administrators":[],"default_limit_bytes":1073741824}`), 0600); err != nil {
				t.Fatal(err)
			}
		}
	}
	a, err := NewAuth(cfg, opts)
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	a.routes(mux)
	return a, mux
}

func oidcBrowser(t *testing.T, mux *http.ServeMux, p *testoidc.Provider, start string, session *http.Cookie) (string, *http.Cookie) {
	t.Helper()
	r := httptest.NewRequest("GET", oidcTestOrigin+start, nil)
	if session != nil {
		r.AddCookie(session)
		r.Header.Set("Sec-Fetch-Site", "same-origin")
	}
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, r)
	if w.Code != 302 {
		t.Fatalf("start: %d %s", w.Code, w.Body)
	}
	flow := w.Result().Cookies()[0]
	if strings.Contains(start, "confirm=1") {
		authorize, err := url.Parse(w.Header().Get("Location"))
		if err != nil || authorize.Query().Get("prompt") != "select_account" {
			t.Fatal("confirmation must prompt for the sign-in account")
		}
	}
	client := *p.Client()
	client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	res, err := client.Get(w.Header().Get("Location"))
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	if res.StatusCode != 302 {
		body, _ := io.ReadAll(res.Body)
		t.Fatalf("provider authorization: %d %s", res.StatusCode, body)
	}
	return res.Header.Get("Location"), flow
}

func oidcTestCallback(mux *http.ServeMux, url string, cookies ...*http.Cookie) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	r := httptest.NewRequest("GET", url, nil)
	for _, cookie := range cookies {
		if cookie != nil {
			r.AddCookie(cookie)
		}
	}
	mux.ServeHTTP(w, r)
	return w
}

func oidcSessionCookie(t *testing.T, w *httptest.ResponseRecorder) *http.Cookie {
	t.Helper()
	if w.Code != 303 {
		t.Fatalf("callback: %d %s", w.Code, w.Body)
	}
	for _, c := range w.Result().Cookies() {
		if c.Name == cookieName {
			return c
		}
	}
	t.Fatal("missing session cookie")
	return nil
}

func TestOIDCLinksPersistedGitHubAccountAndSurvivesRotation(t *testing.T) {
	p := testoidc.New("", time.Now)
	defer p.Server.Close()
	b := &oidcBrokerFixture{accounts: map[string]BrokerRoute{"42": {UID: 32001, Username: "old-account", Socket: "/run/open-habitat/users/old-account/daemon.sock"}}}
	dir := t.TempDir()
	a, _ := oidcTestAuth(t, p, b, dir, nil)
	a.mu.Lock()
	err := a.rememberVerifiedEmail("42", "alice@example.invalid")
	a.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	_, mux := oidcTestAuth(t, p, b, dir, nil)
	start, flow := oidcBrowser(t, mux, p, "/auth/oidc/start?return_to=%2Fsettings", nil)
	w := oidcTestCallback(mux, start, nil)
	if w.Code != 403 || len(b.requests) != 0 {
		t.Fatal("wrong browser reached provisioning")
	}
	w = oidcTestCallback(mux, start, flow)
	c := oidcSessionCookie(t, w)
	if w.Header().Get("Location") != "/settings" || len(b.accounts) != 1 || b.requests[0].ID != "42" || b.requests[0].Operation != "ensure_existing" || b.requests[0].Candidate != "" {
		t.Fatal("migration did not activate original binding only")
	}
	if w = oidcTestCallback(mux, start, flow); w.Code != 403 {
		t.Fatal("replay accepted")
	}
	if w = oidcTestCallback(mux, oidcTestOrigin+"/auth/session", c); w.Code != 200 || !strings.Contains(w.Body.String(), `"provider":"oidc"`) {
		t.Fatalf("invalid OIDC session: %d %s", w.Code, w.Body)
	}
	p.Rotate()
	p.SetClaims(map[string]any{"sub": "new-client-subject"})
	start, flow = oidcBrowser(t, mux, p, oidcStartPath, nil)
	_ = oidcSessionCookie(t, oidcTestCallback(mux, start, flow))
	if len(b.accounts) != 1 || b.requests[len(b.requests)-1].ID != "42" {
		t.Fatal("rotation changed account")
	}
	_, mux = oidcTestAuth(t, p, b, dir, nil)
	if w = oidcTestCallback(mux, oidcTestOrigin+"/auth/session", c); w.Code != 200 {
		t.Fatal("session did not survive restart")
	}
}

func TestOIDCEntraAndTokenConstraints(t *testing.T) {
	tenant := "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	issuer := "https://login.microsoftonline.com/" + tenant + "/v2.0"
	p := testoidc.New(issuer, time.Now)
	defer p.Server.Close()
	for _, tc := range []struct {
		name, key string
		value     any
		want      int
	}{
		{"member", "acct", 0, 303}, {"member-string", "acct", "0", 303},
		{"guest", "acct", 1, 403}, {"missing-acct", "acct", nil, 403},
		{"wrong-tenant", "tid", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", 403},
		{"external-idp", "idp", "https://sts.windows.net/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/", 403},
		{"plain-email-is-not-authoritative", "verified_primary_email", nil, 403},
		{"authoritative-email-scalar", "verified_primary_email", "alice@example.invalid", 303},
		{"ambiguous-primary", "verified_primary_email", []string{"alice@example.invalid", "bob@example.invalid"}, 403},
		{"wrong-issuer", "iss", "https://other.example.invalid", 403},
		{"wrong-audience", "aud", "other", 403}, {"multiple-audiences", "aud", []string{testoidc.ClientID, "other"}, 403},
		{"wrong-azp", "azp", "other", 403}, {"wrong-nonce", "nonce", "not-the-browser-nonce", 403},
		{"no-subject", "sub", nil, 403}, {"not-yet-valid", "nbf", time.Now().Add(2 * time.Minute).Unix(), 403},
		{"expired", "exp", time.Now().Add(-2 * time.Minute).Unix(), 403},
	} {
		t.Run(tc.name, func(t *testing.T) {
			claims := map[string]any{"tid": tenant, "acct": 0, "verified_primary_email": []string{"alice@example.invalid"}}
			claims[tc.key] = tc.value
			p.SetClaims(claims)
			b := &oidcBrokerFixture{accounts: map[string]BrokerRoute{}}
			_, mux := oidcTestAuth(t, p, b, "", nil)
			cb, flow := oidcBrowser(t, mux, p, oidcStartPath, nil)
			w := oidcTestCallback(mux, cb, flow)
			if w.Code != tc.want {
				t.Fatalf("callback got %d want %d: %s", w.Code, tc.want, w.Body)
			}
			if tc.want != 303 && len(b.requests) != 0 {
				t.Fatal("rejected ID token reached broker")
			}
			if tc.want == 303 && (len(b.accounts) != 1 || b.requests[0].ID != subject.NewOIDC(issuer, "synthetic-subject")) {
				t.Fatal("nonstandard Entra identity or missing account")
			}
		})
	}
}

func TestOIDCPreservesExistingOnlyAndRechecksAdmission(t *testing.T) {
	p := testoidc.New("", time.Now)
	defer p.Server.Close()
	b := &oidcBrokerFixture{accounts: map[string]BrokerRoute{}}
	a, mux := oidcTestAuth(t, p, b, "", map[string]string{"42": "alice@example.invalid"})
	cb, flow := oidcBrowser(t, mux, p, oidcStartPath, nil)
	w := oidcTestCallback(mux, cb, flow)
	if w.Code != 403 || len(b.accounts) != 0 || b.requests[0].Candidate != "" || len(a.oidcIDs.Credentials) != 0 {
		t.Fatal("absent migration target created an account")
	}
	b.epochChange = true
	_, mux = oidcTestAuth(t, p, b, "", nil)
	cb, flow = oidcBrowser(t, mux, p, oidcStartPath, nil)
	w = oidcTestCallback(mux, cb, flow)
	if w.Code != 403 || len(b.accounts) != 1 {
		t.Fatal("admission epoch change accepted or new account created incorrectly")
	}
	b.epochChange = false
	p.SetClaims(map[string]any{"email_verified": false})
	_, mux = oidcTestAuth(t, p, b, "", nil)
	cb, flow = oidcBrowser(t, mux, p, oidcStartPath, nil)
	if w := oidcTestCallback(mux, cb, flow); w.Code != 403 || !strings.Contains(w.Body.String(), "verified_email_required") {
		t.Fatal("unverified email was accepted")
	}
}

func TestOIDCLostIndexRefusesOIDCButKeepsIndependentOwnerRoutes(t *testing.T) {
	p := testoidc.New("", time.Now)
	defer p.Server.Close()
	b := &oidcBrokerFixture{accounts: map[string]BrokerRoute{}}
	files := t.TempDir()
	a, _ := oidcTestAuth(t, p, b, files, nil)
	a.mu.Lock()
	err := a.rememberVerifiedEmail("42", "alice@example.invalid")
	a.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Remove(a.oidcFile); err != nil {
		t.Fatal(err)
	}
	b.requests = nil
	_, mux := oidcTestAuth(t, p, b, files, nil)
	if w := oidcTestCallback(mux, oidcTestOrigin+oidcStartPath); w.Code != 503 || len(b.requests) != 0 {
		t.Fatal("database loss treated as fresh installation")
	}
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("POST", oidcTestOrigin+"/auth/passkey/sign-in/begin", nil))
	if w.Code == 404 {
		t.Fatal("owner fallback became unavailable with the OIDC index")
	}
}

func TestOIDCDefinitiveEmailLossRetiresEmailButNotKnownCredential(t *testing.T) {
	p := testoidc.New("", time.Now)
	defer p.Server.Close()
	b := &oidcBrokerFixture{accounts: map[string]BrokerRoute{}}
	a, mux := oidcTestAuth(t, p, b, "", nil)
	start, flow := oidcBrowser(t, mux, p, oidcStartPath, nil)
	_ = oidcSessionCookie(t, oidcTestCallback(mux, start, flow))
	p.SetClaims(map[string]any{"email_verified": false})
	start, flow = oidcBrowser(t, mux, p, oidcStartPath, nil)
	_ = oidcSessionCookie(t, oidcTestCallback(mux, start, flow))
	a.mu.Lock()
	old := a.verifiedEmailOwner("alice@example.invalid")
	a.mu.Unlock()
	if old != "" {
		t.Fatal("explicitly unverified email remained authoritative")
	}
}

func TestOIDCConfirmationOnlyAcceptsAnAlreadyLinkedCredential(t *testing.T) {
	p := testoidc.New("", time.Now)
	defer p.Server.Close()
	b := &oidcBrokerFixture{accounts: map[string]BrokerRoute{}}
	a, mux := oidcTestAuth(t, p, b, "", nil)
	cb, flow := oidcBrowser(t, mux, p, oidcStartPath, nil)
	c := oidcSessionCookie(t, oidcTestCallback(mux, cb, flow))
	key := a.cookieKey(c.Value)
	before := a.sessions[key]
	start := oidcStartPath + "?return_to=%2Fsettings&confirm=1"
	p.SetClaims(map[string]any{"sub": "different-credential-same-email"})
	cb, flow = oidcBrowser(t, mux, p, start, c)
	if w := oidcTestCallback(mux, cb, flow, c); w.Header().Get("Location") != "/settings?confirmation=wrong_account" || a.sessions[key] != before || len(a.oidcIDs.Credentials) != 1 {
		t.Fatal("confirmation attached a credential or changed the session")
	}
	p.SetClaims(nil)
	cb, flow = oidcBrowser(t, mux, p, start, c)
	if w := oidcTestCallback(mux, cb, flow, c); w.Header().Get("Location") != "/settings?confirmation=confirmed" || a.sessions[key].id != before.id || !a.sessions[key].confirmedAt.After(before.confirmedAt) {
		t.Fatal("confirmation failed to refresh the original session")
	}
}

func TestOIDCKnownCredentialOutranksConflictingEmail(t *testing.T) {
	p := testoidc.New("", time.Now)
	defer p.Server.Close()
	b := &oidcBrokerFixture{accounts: map[string]BrokerRoute{
		"42": {UID: 32001, Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"},
		"43": {UID: 32002, Username: "bob", Socket: "/run/open-habitat/users/bob/daemon.sock"},
	}}
	a, mux := oidcTestAuth(t, p, b, "", map[string]string{"42": "alice@example.invalid", "43": "bob@example.invalid"})
	cb, flow := oidcBrowser(t, mux, p, oidcStartPath, nil)
	_ = oidcSessionCookie(t, oidcTestCallback(mux, cb, flow))
	p.SetClaims(map[string]any{"sub": "bob-subject", "email": "bob@example.invalid"})
	cb, flow = oidcBrowser(t, mux, p, oidcStartPath, nil)
	_ = oidcSessionCookie(t, oidcTestCallback(mux, cb, flow))
	p.SetClaims(map[string]any{"sub": "bob-subject", "email": "alice@example.invalid"})
	cb, flow = oidcBrowser(t, mux, p, oidcStartPath, nil)
	_ = oidcSessionCookie(t, oidcTestCallback(mux, cb, flow))
	if len(b.accounts) != 2 || b.requests[len(b.requests)-1].ID != "43" || a.verifiedEmailOwner("alice@example.invalid") != "42" {
		t.Fatalf("known account was remapped or claimed another address")
	}
}

func TestOIDCCallbackRejectsAmbiguousQuery(t *testing.T) {
	p := testoidc.New("", time.Now)
	defer p.Server.Close()
	b := &oidcBrokerFixture{accounts: map[string]BrokerRoute{}}
	_, mux := oidcTestAuth(t, p, b, "", nil)
	cb, flow := oidcBrowser(t, mux, p, oidcStartPath, nil)
	u, _ := url.Parse(cb)
	for _, tail := range []string{"&state=duplicate", "&code=duplicate", "&error=access_denied"} {
		if w := oidcTestCallback(mux, u.String()+tail, flow); w.Code != 400 {
			t.Fatalf("ambiguous response status %d", w.Code)
		}
	}
	w := oidcTestCallback(mux, cb+"&scope=openid+profile+email&authuser=0&hd=example.invalid&return_to=https%3A%2F%2Fother.invalid", flow)
	_ = oidcSessionCookie(t, w)
	if w.Header().Get("Location") != "/workspaces" {
		t.Fatal("provider extension overrode pending return destination")
	}
}

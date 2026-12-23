package gateway

import (
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"log/slog"
	"math/big"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

const (
	msTenant  = "11111111-2222-4333-8444-555555555555"
	msTenant2 = "11111111-2222-4333-8444-666666666666"
	msClient  = "22222222-2222-4333-8444-555555555555"
	msClient2 = "22222222-2222-4333-8444-666666666666"
	msID      = "0123456789abcdef0123456789abcdef"
	msSecret  = "vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv"
)

func syntheticMicrosoftApp(t *testing.T, tenant, client string, notAfter time.Time) (microsoftApp, *rsa.PublicKey) {
	t.Helper()
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	cert := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "synthetic"}, NotBefore: notAfter.Add(-48 * time.Hour), NotAfter: notAfter}
	der, err := x509.CreateCertificate(rand.Reader, cert, cert, &key.PublicKey, key)
	if err != nil {
		t.Fatal(err)
	}
	pkcs8, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		t.Fatal(err)
	}
	return microsoftApp{Tenant: tenant, Label: "Example Oy", Client: client,
		Certificate: string(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der})),
		PrivateKey:  string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: pkcs8}))}, &key.PublicKey
}

func writeMicrosoftApps(t *testing.T, path string, apps ...microsoftApp) {
	t.Helper()
	b, _ := json.Marshal(map[string]any{"version": 1, "apps": apps})
	if err := os.WriteFile(path, b, 0600); err != nil {
		t.Fatal(err)
	}
}

type msDesk struct {
	t            *testing.T
	h            http.Handler
	a            *Auth
	now          *time.Time
	cookie       *http.Cookie
	csrf         string
	calls        []secrets.MicrosoftCall
	reply        secrets.MicrosoftReply
	err          error
	log          *bytes.Buffer
	unauthorized bool
}

func newMSDesk(t *testing.T) *msDesk {
	h, a, _, _, now := fixture(t)
	d := &msDesk{t: t, h: h, a: a, now: now, log: &bytes.Buffer{}}
	d.cookie, d.csrf = d.signIn()
	a.log = slog.New(slog.NewJSONHandler(d.log, nil))
	a.microsoft.appsFile = filepath.Join(t.TempDir(), "microsoft-apps.json")
	app, _ := syntheticMicrosoftApp(t, msTenant, msClient, time.Now().Add(24*time.Hour))
	writeMicrosoftApps(t, a.microsoft.appsFile, app)
	d.reply = secrets.MicrosoftReply{Connections: []secrets.MicrosoftConnectionView{{ID: msID, Tenant: msTenant, Client: msClient, Address: "aino@example.test", State: "ready", Granted: []string{"files_read"}, Allowed: []string{}, Generation: msID}}}
	a.microsoft.call = func(_ context.Context, person string, uid int, c secrets.MicrosoftCall) (secrets.MicrosoftReply, error) {
		if person != "alice" || uid != 1001 {
			t.Errorf("call targeted %q (%d)", person, uid)
		}
		d.calls = append(d.calls, c)
		reply := d.reply
		if c.Operation == "begin" {
			reply.Flow, reply.Challenge, reply.Nonce = msID, msSecret, msSecret
		}
		return reply, d.err
	}
	orig := a.broker
	a.broker = statusBrokerFunc(func(ctx context.Context, r BrokerRequest) (BrokerReply, error) {
		if d.unauthorized {
			return BrokerReply{}, BrokerDenied
		}
		return orig.Exchange(ctx, r)
	})
	return d
}

func (d *msDesk) signIn() (*http.Cookie, string) {
	flow, c := start(d.t, d.h)
	cookie := callback(d.h, flow, c).Result().Cookies()[1]
	return cookie, extractCSRF(d.t, request(d.h, "GET", "/auth/session", cookie).Body.String())
}

func (d *msDesk) post(op, body string, edit ...func(*http.Request)) *httptest.ResponseRecorder {
	r := httptest.NewRequest("POST", "https://host.test"+microsoftPrefix+op, strings.NewReader(body))
	r.AddCookie(d.cookie)
	r.Header.Set("Origin", "https://host.test")
	r.Header.Set("X-Agent-Host-CSRF", d.csrf)
	for _, e := range edit {
		e(r)
	}
	w := httptest.NewRecorder()
	d.h.ServeHTTP(w, r)
	return w
}

func (d *msDesk) view() microsoftView {
	d.t.Helper()
	w := d.post("status", "")
	var v microsoftView
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &v) != nil {
		d.t.Fatalf("status %d %s", w.Code, w.Body)
	}
	return v
}

// connect returns the query Microsoft is sent.
func (d *msDesk) connect() url.Values {
	d.t.Helper()
	w := d.post("connect", `{"tenant_id":"`+msTenant+`"}`)
	var reply struct{ Location string }
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &reply) != nil {
		d.t.Fatalf("connect %d %s", w.Code, w.Body)
	}
	u, err := url.Parse(reply.Location)
	if err != nil || u.Scheme+"://"+u.Host+u.Path != "https://login.microsoftonline.com/"+msTenant+"/oauth2/v2.0/authorize" {
		d.t.Fatal("location", reply.Location)
	}
	return u.Query()
}

func (d *msDesk) completes() (n int) {
	for _, c := range d.calls {
		if c.Operation == "complete" {
			n++
		}
	}
	return n
}

func TestMicrosoftSettingsNeedThePersonsOwnSession(t *testing.T) {
	allow := `{"connection":"` + msID + `","generation":"` + msID + `","allowed":["files_read"]}`
	for name, tc := range map[string]struct {
		op, body string
		edit     func(*http.Request)
		withdraw bool
		code     int
	}{
		"allow":               {"allow", allow, nil, false, 200},
		"no session":          {"allow", allow, func(r *http.Request) { r.Header.Del("Cookie") }, false, 401},
		"another origin":      {"allow", allow, func(r *http.Request) { r.Header.Set("Origin", "https://other.test") }, false, 403},
		"no csrf":             {"allow", allow, func(r *http.Request) { r.Header.Del("X-Agent-Host-CSRF") }, false, 403},
		"withdrawn":           {"allow", allow, nil, true, 403},
		"a read":              {"allow", allow, func(r *http.Request) { r.Method = "GET" }, false, 405},
		"query":               {"allow?person=bob", allow, nil, false, 400},
		"no generation":       {"allow", `{"connection":"` + msID + `","allowed":[]}`, nil, false, 400},
		"another field":       {"disconnect", `{"connection":"` + msID + `","person":"bob"}`, nil, false, 400},
		"unapproved tenant":   {"connect", `{"tenant_id":"` + msTenant2 + `"}`, nil, false, 409},
		"internal operations": {"complete", `{}`, nil, false, 404},
	} {
		t.Run(name, func(t *testing.T) {
			d := newMSDesk(t)
			d.unauthorized = tc.withdraw
			edit := tc.edit
			if edit == nil {
				edit = func(*http.Request) {}
			}
			w := d.post(tc.op, tc.body, edit)
			if w.Code != tc.code || (len(d.calls) == 1) != (tc.code == 200) {
				t.Fatalf("status %d, %d calls: %s", w.Code, len(d.calls), w.Body)
			}
		})
	}
	d := newMSDesk(t)
	d.err = secrets.ErrMicrosoftRefused
	if w := d.post("allow", allow); w.Code != 409 {
		t.Fatal("stale change", w.Code)
	}
	d.err = errors.New("synthetic-native-error")
	if w := d.post("allow", allow); w.Code != 503 || strings.Contains(w.Body.String()+d.log.String(), "synthetic-native-error") {
		t.Fatal("unavailable companion", w.Code, w.Body)
	}
}

func TestMicrosoftSignInReturnsOnceToTheSessionThatBeganIt(t *testing.T) {
	d := newMSDesk(t)
	q := d.connect()
	begin := d.calls[0]
	if begin.Client != msClient || begin.Redirect != "https://host.test/auth/microsoft/callback" || q.Get("redirect_uri") != begin.Redirect || q.Get("client_id") != msClient ||
		q.Get("code_challenge") != msSecret || q.Get("code_challenge_method") != "S256" || q.Get("nonce") != msSecret || q.Get("response_type") != "code" || len(q.Get("state")) < 40 {
		t.Fatalf("sign-in request: %+v %v", begin, q)
	}
	back := func(cookie *http.Cookie, query string) *httptest.ResponseRecorder {
		w := request(d.h, "GET", microsoftCallbackPath+"?"+query, cookie)
		if w.Code == 303 && (w.Header().Get("Location") != "/settings/agent-data#protected-microsoft" || w.Header().Get("Referrer-Policy") != "no-referrer" || w.Header().Get("Cache-Control") != "no-store") {
			t.Fatalf("callback left something behind: %v", w.Header())
		}
		return w
	}
	good := "code=synthetic-code&session_state=x&state=" + q.Get("state")
	other, _ := d.signIn()
	if back(other, good); d.completes() != 0 {
		t.Fatal("another session of the same person completed the sign-in")
	}
	if w := request(d.h, "GET", microsoftCallbackPath+"?"+good); w.Code != 303 || d.completes() != 0 {
		t.Fatal("completed without a session")
	}
	if w := back(d.cookie, good+"&state=second"); w.Code != 400 || d.completes() != 0 {
		t.Fatal("two states", w.Code)
	}
	back(d.cookie, good)
	if d.completes() != 1 || d.calls[len(d.calls)-1].Code != "synthetic-code" || d.calls[len(d.calls)-1].Flow != msID || d.calls[len(d.calls)-1].Session != begin.Session {
		t.Fatalf("complete: %+v", d.calls)
	}
	if v := d.view(); v.SignIn != "connected" {
		t.Fatalf("outcome %q", v.SignIn)
	}
	back(d.cookie, good)
	if d.completes() != 1 || d.view().SignIn != "expired" {
		t.Fatal("a state was used twice")
	}

	for name, tc := range map[string]struct {
		query, want string
		before      func()
	}{
		"declined":  {"error=access_denied&error_description=private-provider-text", "declined", nil},
		"consent":   {"error=consent_required", "application", nil},
		"too late":  {"code=synthetic-code", "expired", func() { *d.now = d.now.Add(microsoftFlowTTL) }},
		"withdrawn": {"code=synthetic-code", "unavailable", func() { d.unauthorized = true }},
	} {
		q := d.connect()
		if tc.before != nil {
			tc.before()
		}
		back(d.cookie, tc.query+"&state="+q.Get("state"))
		d.unauthorized = false
		if got := d.view().SignIn; got != tc.want || d.completes() != 1 {
			t.Errorf("%s: outcome %q, %d exchanges", name, got, d.completes())
		}
	}
	d.reply.Reason = secrets.MicrosoftSignInMismatch
	back(d.cookie, "code=synthetic-code&state="+d.connect().Get("state"))
	d.reply.Reason = ""
	if got := d.view().SignIn; got != "account_mismatch" {
		t.Errorf("companion's reason: %q", got)
	}
	if strings.Contains(d.log.String(), "synthetic-code") || strings.Contains(d.log.String(), "private-provider-text") || strings.Contains(d.log.String(), q.Get("state")) {
		t.Fatal("callback data in the log")
	}
}

func TestMicrosoftSignOutEndsTheExchange(t *testing.T) {
	d := newMSDesk(t)
	q := d.connect()
	inside, ended := make(chan struct{}), make(chan struct{})
	d.a.microsoft.call = func(ctx context.Context, _ string, _ int, c secrets.MicrosoftCall) (secrets.MicrosoftReply, error) {
		close(inside)
		select {
		case <-ctx.Done():
			close(ended)
		case <-time.After(10 * time.Second):
		}
		return secrets.MicrosoftReply{}, secrets.ErrRefused
	}
	done := make(chan struct{})
	go func() {
		defer close(done)
		request(d.h, "GET", microsoftCallbackPath+"?code=synthetic-code&state="+q.Get("state"), d.cookie)
	}()
	<-inside
	r := httptest.NewRequest("POST", "https://host.test/auth/logout", nil)
	r.AddCookie(d.cookie)
	r.Header.Set("Origin", "https://host.test")
	r.Header.Set("X-Agent-Host-CSRF", d.csrf)
	w := httptest.NewRecorder()
	d.h.ServeHTTP(w, r)
	<-done
	select {
	case <-ended:
	default:
		t.Fatal("the exchange went on without its session", w.Code)
	}
}

func TestMicrosoftViewFollowsTheOperatorsApplications(t *testing.T) {
	d := newMSDesk(t)
	if v := d.view(); !v.Available || v.Connections[0].State != "ready" || v.Organisations[0].Label != "Example Oy" {
		t.Fatalf("view %+v", v)
	}
	app, _ := syntheticMicrosoftApp(t, msTenant, msClient2, time.Now().Add(time.Hour))
	writeMicrosoftApps(t, d.a.microsoft.appsFile, app)
	if v := d.view(); v.Connections[0].State != "application_changed" {
		t.Fatalf("replaced application: %+v", v)
	}
	for name, breakIt := range map[string]func(){
		"readable by others": func() { os.Chmod(d.a.microsoft.appsFile, 0644) },
		"two for one tenant": func() {
			os.Chmod(d.a.microsoft.appsFile, 0600)
			writeMicrosoftApps(t, d.a.microsoft.appsFile, app, app)
		},
		"missing": func() { os.Remove(d.a.microsoft.appsFile) },
	} {
		_ = name
		breakIt()
		if v := d.view(); v.Available || v.Connections[0].State != "application_changed" {
			t.Fatalf("%s: %+v", name, v)
		}
		writeMicrosoftApps(t, d.a.microsoft.appsFile, app)
		os.Chmod(d.a.microsoft.appsFile, 0600)
	}
}

type msBroker struct {
	Broker
	bound []BoundUser
}

func (b msBroker) ListBound(context.Context) ([]BoundUser, error)    { return b.bound, nil }
func (b msBroker) LookupBound(context.Context, string) (bool, error) { return true, nil }

func TestMicrosoftAssertionsAreForAnAdmittedPersonsApprovedApplication(t *testing.T) {
	d := newMSDesk(t)
	d.a.broker = msBroker{d.a.broker, []BoundUser{{ID: d.subject(), Username: "alice"}, {ID: "7", Username: "bob"}}}
	app, public := syntheticMicrosoftApp(t, msTenant, msClient, time.Now().Add(time.Hour))
	expired, _ := syntheticMicrosoftApp(t, msTenant2, msClient2, time.Now().Add(-time.Hour))
	writeMicrosoftApps(t, d.a.microsoft.appsFile, app, expired)
	ask := func(person, path, body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		d.a.MicrosoftApps(w, httptest.NewRequest("POST", path, strings.NewReader(body)), person)
		return w
	}
	good := `{"tenant_id":"` + msTenant + `","client_id":"` + msClient + `"}`
	for name, tc := range map[string]struct {
		person, path, body string
		code               int
	}{
		"no companion":           {"", secrets.MicrosoftAssertionPath, good, 403},
		"unbound person":         {"carol", secrets.MicrosoftAssertionPath, good, 403},
		"another binding":        {"bob", secrets.MicrosoftAssertionPath, good, 403},
		"unapproved client":      {"alice", secrets.MicrosoftAssertionPath, `{"tenant_id":"` + msTenant + `","client_id":"` + msClient2 + `"}`, 403},
		"unapproved tenant":      {"alice", secrets.MicrosoftAppPath, `{"tenant_id":"` + msClient + `"}`, 403},
		"expired certificate":    {"alice", secrets.MicrosoftAssertionPath, `{"tenant_id":"` + msTenant2 + `","client_id":"` + msClient2 + `"}`, 503},
		"bytes to sign":          {"alice", secrets.MicrosoftAssertionPath, `{"tenant_id":"` + msTenant + `","client_id":"` + msClient + `","claims":{}}`, 400},
		"assertion from the app": {"alice", secrets.MicrosoftAppPath, good, 400},
		"another path":           {"alice", "/v1/microsoft/key", good, 404},
	} {
		if w := ask(tc.person, tc.path, tc.body); w.Code != tc.code || w.Body.Len() != 0 {
			t.Errorf("%s: %d %s", name, w.Code, w.Body)
		}
	}
	w := ask("alice", secrets.MicrosoftAssertionPath, good)
	var reply secrets.MicrosoftAppReply
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &reply) != nil || reply.Client != msClient {
		t.Fatalf("assertion: %d %s", w.Code, w.Body)
	}
	parts := strings.Split(reply.Assertion, ".")
	if len(parts) != 3 {
		t.Fatal("not a JWT")
	}
	sum := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	sig, _ := base64.RawURLEncoding.DecodeString(parts[2])
	if err := rsa.VerifyPSS(public, crypto.SHA256, sum[:], sig, &rsa.PSSOptions{SaltLength: 32}); err != nil {
		t.Fatal("signature", err)
	}
	var header map[string]string
	var claims map[string]any
	raw, _ := base64.RawURLEncoding.DecodeString(parts[0])
	_ = json.Unmarshal(raw, &header)
	raw, _ = base64.RawURLEncoding.DecodeString(parts[1])
	_ = json.Unmarshal(raw, &claims)
	block, _ := pem.Decode([]byte(app.Certificate))
	thumb := sha256.Sum256(block.Bytes)
	if header["alg"] != "PS256" || header["x5t#S256"] != base64.RawURLEncoding.EncodeToString(thumb[:]) || claims["iss"] != msClient || claims["sub"] != msClient ||
		claims["aud"] != "https://login.microsoftonline.com/"+msTenant+"/oauth2/v2.0/token" || claims["exp"].(float64)-claims["nbf"].(float64) > 600 {
		t.Fatalf("claims %v %v", header, claims)
	}
	d.unauthorized = true
	if w := ask("alice", secrets.MicrosoftAppPath, `{"tenant_id":"`+msTenant+`"}`); w.Code != 403 {
		t.Fatal("a withdrawn person's companion was answered", w.Code)
	}
}

func (d *msDesk) subject() string {
	d.a.mu.Lock()
	defer d.a.mu.Unlock()
	for _, s := range d.a.sessions {
		return s.identity.Subject
	}
	return ""
}

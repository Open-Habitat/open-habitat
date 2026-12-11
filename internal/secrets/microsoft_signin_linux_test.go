//go:build linux

package secrets

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/msmcp"
)

// Synthetic organisation, application and account. No real tenant, token or
// person.
const (
	synthTenant  = "00000000-0000-4000-8000-0000000000a1"
	synthClient  = "00000000-0000-4000-8000-0000000000b2"
	synthObject  = "00000000-0000-4000-8000-0000000000c3"
	synthHome    = synthObject + "." + synthTenant
	synthName    = "a@example.test~" + synthTenant
	synthRefresh = "synthetic-refresh-token-not-real"
	msSessionA   = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
	msSessionB   = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
)

// entra is a synthetic Microsoft identity platform: device code, token
// endpoint (pending once, then the grant) and Graph's /me.
type entra struct {
	mu      sync.Mutex
	upn     string
	scope   string
	error   string // a terminal token error instead of the grant
	polls   int
	devices int
	pending bool          // every poll answers pending
	hold    chan struct{} // when set, the device code waits for it
}

func (e *entra) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	e.mu.Lock()
	hold := e.hold
	e.mu.Unlock()
	if hold != nil && strings.HasSuffix(r.URL.Path, "/devicecode") {
		<-hold
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	w.Header().Set("Content-Type", "application/json")
	switch r.URL.Path {
	case "/" + synthTenant + "/oauth2/v2.0/devicecode":
		_ = r.ParseForm()
		if r.Form.Get("client_id") != synthClient {
			w.WriteHeader(400)
			json.NewEncoder(w).Encode(map[string]string{"error": "invalid_client"})
			return
		}
		e.devices++
		json.NewEncoder(w).Encode(map[string]any{"device_code": "dev-1", "user_code": "ABCD-EFGH", "verification_uri": "https://microsoft.com/devicelogin", "expires_in": 300, "interval": 1})
	case "/" + synthTenant + "/oauth2/v2.0/token":
		e.polls++
		if e.polls == 1 || e.pending {
			w.WriteHeader(400)
			json.NewEncoder(w).Encode(map[string]string{"error": "authorization_pending"})
			return
		}
		if e.error != "" {
			w.WriteHeader(400)
			json.NewEncoder(w).Encode(map[string]string{"error": e.error})
			return
		}
		json.NewEncoder(w).Encode(map[string]any{"access_token": "synthetic-access", "refresh_token": synthRefresh, "expires_in": 3600, "scope": e.scope})
	case "/me":
		if r.Header.Get("Authorization") != "Bearer synthetic-access" {
			w.WriteHeader(401)
			return
		}
		json.NewEncoder(w).Encode(map[string]string{"id": synthObject, "userPrincipalName": e.upn})
	default:
		w.WriteHeader(404)
	}
}

// fakeTools writes the two native programs as shell scripts: the adapter
// writes a cache that holds no part of the grant and names the account;
// the server answers --list-accounts with the pinned home.
func fakeTools(t *testing.T) map[string]string { return fakeToolsIn(t.TempDir(), "", "") }

// fakeToolsIn writes them into dir; with serve set, the server runs that
// program as a fake native MCP server recording into the connection's HOME.
// With gate set, the adapter waits while that file exists.
func fakeToolsIn(dir, serve, gate string) map[string]string {
	wait := ""
	if gate != "" {
		wait = `while [ -e "` + gate + `" ]; do sleep 0.02; done`
	}
	run := "exit 3"
	if serve != "" {
		run = `SECRETS_FAKE_NATIVE="$HOME" exec ` + serve
	}
	adapter := filepath.Join(dir, "microsoft-native")
	server := filepath.Join(dir, "ms-365-mcp-server")
	os.WriteFile(adapter, []byte(`#!/bin/sh
cat >/dev/null
`+wait+`
printf 'encrypted-cache' > "$MS365_MCP_TOKEN_CACHE_PATH"
printf '{}' > "$MS365_MCP_SELECTED_ACCOUNT_PATH"
printf 'key' > "$HOME/.cache-key"
printf '%s\n' "$HOME" > "$HOME/.adapter-home"
printf '{"success":true,"account":{"tenant_id":"`+synthTenant+`","local_account_id":"`+synthObject+`","home_account_id":"`+synthHome+`"}}'
`), 0755)
	os.WriteFile(server, []byte(`#!/bin/sh
for a in "$@"; do last=$a; done
[ "$last" = --list-accounts ] || { `+run+`; }
[ "$MS365_MCP_EXPECTED_HOME_ACCOUNT_ID" = "`+synthHome+`" ] || exit 4
printf '{"accounts":[{"id":"%s"}]}' "$MS365_MCP_EXPECTED_HOME_ACCOUNT_ID"
`), 0755)
	return map[string]string{"microsoft-native": adapter, "ms-365-mcp-server": server}
}

type signinHarness struct {
	m     *Microsoft
	entra *entra
	state string
	op    *integrationapps.MicrosoftOperator
	opMu  *sync.Mutex
}

func newSigninHarness(t *testing.T) *signinHarness {
	t.Helper()
	e := &entra{upn: "A@example.test", scope: "openid profile offline_access User.Read Mail.ReadWrite Mail.Send"}
	srv := httptest.NewServer(e)
	t.Cleanup(srv.Close)
	op := &integrationapps.MicrosoftOperator{Sections: map[string]integrationapps.MicrosoftRegistration{"microsoft": {ClientID: synthClient, TenantID: synthTenant}}, Tools: fakeTools(t)}
	var mu sync.Mutex
	oldLoad, oldLogin, oldMe, oldFloor := loadOperator, microsoftLoginBase, microsoftGraphMe, microsoftPollFloor
	fixtureTools = true
	t.Cleanup(func() { fixtureTools = false })
	loadOperator = func() (integrationapps.MicrosoftOperator, bool) {
		mu.Lock()
		defer mu.Unlock()
		return *op, true
	}
	microsoftLoginBase, microsoftGraphMe, microsoftPollFloor = srv.URL+"/", srv.URL+"/me", 10*time.Millisecond
	t.Cleanup(func() {
		loadOperator, microsoftLoginBase, microsoftGraphMe, microsoftPollFloor = oldLoad, oldLogin, oldMe, oldFloor
	})
	state := t.TempDir()
	ctx, cancel := context.WithCancel(context.Background())
	m := newMicrosoft(ctx, Config{State: state})
	t.Cleanup(func() {
		cancel()
		m.wg.Wait()
	})
	if m.store == nil {
		t.Fatal("no store")
	}
	return &signinHarness{m: m, entra: e, state: state, op: op, opMu: &mu}
}

func (h *signinHarness) wait(t *testing.T, session string) *MicrosoftSignInView {
	t.Helper()
	deadline := time.Now().Add(10 * time.Second)
	for {
		_, v := h.m.View(session)
		if v != nil && (v.State == SignInDone || v.State == SignInFailed) {
			return v
		}
		if time.Now().After(deadline) {
			t.Fatalf("sign-in did not finish: %+v", v)
		}
		time.Sleep(10 * time.Millisecond)
	}
}

// A fresh sign-in writes the connection only into the companion's state,
// with the grant only in the native cache's hands, and the resolver runs
// it with exactly the companion's paths, the pinned account and the grant.
func TestMicrosoftSignInHoldsAConnection(t *testing.T) {
	h := newSigninHarness(t)
	if err := h.m.BeginSignIn(context.Background(), msSessionA, synthName, "full"); err != nil {
		t.Fatal(err)
	}
	if _, v := h.m.View(msSessionA); v == nil || v.State != SignInWaiting && v.State != SignInCompleting && v.State != SignInDone {
		t.Fatalf("view %+v", v)
	} else if v.State == SignInWaiting && (v.UserCode != "ABCD-EFGH" || v.URI != "https://microsoft.com/devicelogin" || v.ExpiresAt == nil) {
		t.Fatalf("waiting view %+v", v)
	}
	if v := h.wait(t, msSessionA); v.State != SignInDone || v.Connection != synthName || v.UserCode != "" {
		t.Fatalf("finished %+v", v)
	}
	conns, _ := h.m.View(msSessionA)
	if len(conns) != 1 || conns[0] != (MicrosoftConnectionView{Name: synthName, Level: "full", State: "ready"}) {
		t.Fatalf("connections %+v", conns)
	}
	dir := filepath.Join(h.state, "microsoft", synthName)
	home, _ := os.ReadFile(filepath.Join(dir, ".adapter-home"))
	if strings.TrimSpace(string(home)) == dir || !strings.HasPrefix(strings.TrimSpace(string(home)), filepath.Join(h.state, "microsoft", ".pending-")) {
		t.Fatalf("adapter ran outside a staging directory: %q", home)
	}
	// The grant reached only the adapter's stdin.
	filepath.Walk(h.state, func(p string, info os.FileInfo, err error) error {
		if err == nil && info.Mode().IsRegular() {
			if b, _ := os.ReadFile(p); strings.Contains(string(b), synthRefresh) || strings.Contains(string(b), "synthetic-access") {
				t.Errorf("%s holds the grant", p)
			}
			if info.Mode().Perm()&0077 != 0 {
				t.Errorf("%s is %v", p, info.Mode())
			}
		}
		return nil
	})
	b, err := h.m.store.resolver()(synthName)
	if err != nil {
		t.Fatal(err)
	}
	if b.Path != h.op.Tools["ms-365-mcp-server"] || b.Dir != dir || b.Account != synthName {
		t.Fatalf("binding %+v", b)
	}
	if i := slices.Index(b.Args, "--allowed-scopes"); i < 0 || b.Args[i+1] != "User.Read Mail.ReadWrite Mail.Send" {
		t.Fatalf("args %v", b.Args)
	}
	if i := slices.Index(b.Args, "--enabled-tools"); i < 0 || strings.Contains(b.Args[i+1], "download-bytes-to-file") || !strings.Contains(b.Args[i+1], "send-mail") {
		t.Fatalf("enabled tools %v", b.Args)
	}
	for _, want := range []string{"HOME=" + dir, "MS365_MCP_TOKEN_CACHE_PATH=" + filepath.Join(dir, ".token-cache.json"), "MS365_MCP_EXPECTED_HOME_ACCOUNT_ID=" + synthHome, "MS365_MCP_CLIENT_ID=" + synthClient} {
		if !slices.Contains(b.Env, want) {
			t.Errorf("env lacks %s: %v", want, b.Env)
		}
	}
	// A fresh sign-in is a new generation, so an approval shown under the
	// old one names nothing.
	h.entra.mu.Lock()
	h.entra.polls = 0
	h.entra.mu.Unlock()
	if err := h.m.BeginSignIn(context.Background(), msSessionA, synthName, "full"); err != nil {
		t.Fatal(err)
	}
	h.wait(t, msSessionA)
	b2, err := h.m.store.resolver()(synthName)
	if err != nil || b2.Key == b.Key || msmcp.Generation(b2.Key) == msmcp.Generation(b.Key) {
		t.Fatalf("re-sign-in kept the generation: %v", err)
	}
	// The operator withdrawing the application stops the connection.
	h.opMu.Lock()
	h.op.Sections = map[string]integrationapps.MicrosoftRegistration{}
	h.opMu.Unlock()
	if _, err := h.m.store.resolver()(synthName); err == nil {
		t.Fatal("resolved without the operator's application")
	}
	if conns, _ := h.m.View(msSessionA); len(conns) != 1 || conns[0].State != "unavailable" {
		t.Fatalf("connections %+v", conns)
	}
}

// Another session neither sees the code nor takes over or cancels the
// sign-in; the session that began it can cancel it.
func TestMicrosoftSignInBelongsToItsSession(t *testing.T) {
	h := newSigninHarness(t)
	h.entra.mu.Lock()
	h.entra.pending = true
	h.entra.mu.Unlock()
	if err := h.m.BeginSignIn(context.Background(), msSessionA, synthName, "full"); err != nil {
		t.Fatal(err)
	}
	if _, v := h.m.View(msSessionB); v == nil || *v != (MicrosoftSignInView{State: SignInBusy}) {
		t.Fatalf("other session sees %+v", v)
	}
	if h.m.BeginSignIn(context.Background(), msSessionB, synthName, "full") == nil {
		t.Fatal("another session took over a running sign-in")
	}
	h.m.CancelSignIn(msSessionB)
	time.Sleep(100 * time.Millisecond) // several polls
	if _, v := h.m.View(msSessionA); v == nil || v.State != SignInWaiting || v.UserCode == "" {
		t.Fatalf("another session cancelled it: %+v", v)
	}
	h.m.CancelSignIn(msSessionA)
	if _, v := h.m.View(msSessionA); v != nil {
		t.Fatalf("after cancel %+v", v)
	}
	if len(h.m.store.names()) != 0 {
		t.Fatal("a cancelled sign-in held a connection")
	}
}

// Signing in as someone other than the named connection, a declined code
// or an unconfigured level hold nothing.
func TestMicrosoftSignInFailuresHoldNothing(t *testing.T) {
	for name, c := range map[string]struct {
		upn, err, level, reason string
	}{
		"other account": {upn: "b@example.test", level: "full", reason: ReasonAccountMismatch},
		"declined":      {upn: "a@example.test", err: "authorization_declined", level: "full", reason: ReasonDeclined},
		"no level":      {upn: "a@example.test", level: "read", reason: ReasonApplication},
	} {
		t.Run(name, func(t *testing.T) {
			h := newSigninHarness(t)
			h.entra.upn, h.entra.error = c.upn, c.err
			if err := h.m.BeginSignIn(context.Background(), msSessionA, synthName, c.level); err != nil {
				t.Fatal(err)
			}
			if v := h.wait(t, msSessionA); v.State != SignInFailed || v.Reason != c.reason {
				t.Fatalf("got %+v", v)
			}
			entries, _ := os.ReadDir(filepath.Join(h.state, "microsoft"))
			if len(entries) != 0 {
				t.Fatalf("left %v", entries)
			}
		})
	}
}

// Disconnect removes the cache and key; the resolver then refuses. Leftover
// staging from a crash is swept at the next start.
func TestMicrosoftDisconnectAndSweep(t *testing.T) {
	h := newSigninHarness(t)
	h.m.BeginSignIn(context.Background(), msSessionA, synthName, "full")
	h.wait(t, msSessionA)
	if err := h.m.Disconnect(context.Background(), synthName); err != nil {
		t.Fatal(err)
	}
	if _, err := h.m.store.resolver()(synthName); err == nil {
		t.Fatal("resolved a disconnected connection")
	}
	entries, _ := os.ReadDir(filepath.Join(h.state, "microsoft"))
	if len(entries) != 0 {
		t.Fatalf("left %v", entries)
	}
	if h.m.Disconnect(context.Background(), "../escape") == nil {
		t.Fatal("disconnected a name outside the vocabulary")
	}
	os.Mkdir(filepath.Join(h.state, "microsoft", ".pending-x"), 0700)
	os.WriteFile(filepath.Join(h.state, "microsoft", ".pending-x", ".token-cache.json"), []byte("x"), 0600)
	if _, err := newMicrosoftStore(h.state); err != nil {
		t.Fatal(err)
	}
	if entries, _ := os.ReadDir(filepath.Join(h.state, "microsoft")); len(entries) != 0 {
		t.Fatalf("not swept: %v", entries)
	}
}

// The control route carries only the closed vocabulary, and the gateway's
// decoder accepts what it sends.
func TestMicrosoftConnectionsControl(t *testing.T) {
	h := newSigninHarness(t)
	handler := Handler(Config{State: h.state}, h.m, nil)
	post := func(op, body string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		req := httptest.NewRequest("POST", microsoftControlPrefix+op, strings.NewReader(body))
		handler.ServeHTTP(rec, req)
		return rec
	}
	rec := post("signin", `{"session":"`+msSessionA+`","connection":"`+synthName+`","level":"full"}`)
	if rec.Code != 200 {
		t.Fatalf("signin %d %s", rec.Code, rec.Body)
	}
	if _, err := DecodeMicrosoftReply(rec.Body); err != nil {
		t.Fatal(err)
	}
	h.wait(t, msSessionA)
	rec = post("status", `{"session":"`+msSessionB+`"}`)
	reply, err := DecodeMicrosoftReply(rec.Body)
	if err != nil || len(reply.Connections) != 1 || reply.SignIn != nil {
		t.Fatalf("status %+v %v", reply, err)
	}
	for _, bad := range []string{
		`{"session":"short"}`,
		`{"session":"` + msSessionA + `","connection":"` + synthName + `"}`,
		`{"session":"` + msSessionA + `","extra":1}`,
	} {
		if rec := post("status", bad); rec.Code != 400 && rec.Code != 409 {
			t.Errorf("%s: %d", bad, rec.Code)
		}
	}
	if rec := post("unknown", `{"session":"`+msSessionA+`"}`); rec.Code != 404 {
		t.Errorf("unknown op %d", rec.Code)
	}
	if rec := post("disconnect", `{"session":"`+msSessionA+`","connection":"`+synthName+`"}`); rec.Code != 200 {
		t.Fatalf("disconnect %d", rec.Code)
	}
	if rec := post("session-end", `{"session":"`+msSessionA+`"}`); rec.Code != 204 {
		t.Fatalf("session-end %d", rec.Code)
	}
	// The decoder refuses anything outside the vocabulary.
	for _, bad := range []string{
		`{"version":1,"connections":[{"name":"x","level":"full","state":"ready"}]}`,
		`{"version":1,"connections":[],"sign_in":{"state":"busy","user_code":"ABCD"}}`,
		`{"version":1,"connections":[],"sign_in":{"state":"waiting","connection":"` + synthName + `","level":"full","user_code":"ABCD-EFGH","verification_uri":"https://evil.example/","expires_at":"2030-01-01T00:00:00Z"}}`,
		`{"version":1,"connections":[],"sign_in":{"state":"failed","connection":"` + synthName + `","level":"full","reason":"AADSTS50076: text"}}`,
		`{"version":1,"connections":[],"token":"x"}`,
	} {
		if _, err := DecodeMicrosoftReply(strings.NewReader(bad)); err == nil {
			t.Errorf("accepted %s", bad)
		}
	}
}

// A cancel or another session arriving while Microsoft is asked for the code
// is not overwritten when the answer comes.
func TestMicrosoftSignInReservedDuringDeviceCode(t *testing.T) {
	h := newSigninHarness(t)
	hold := make(chan struct{})
	h.entra.mu.Lock()
	h.entra.hold = hold
	h.entra.mu.Unlock()
	done := make(chan error, 1)
	go func() { done <- h.m.BeginSignIn(context.Background(), msSessionA, synthName, "full") }()
	deadline := time.Now().Add(5 * time.Second)
	for {
		if _, v := h.m.View(msSessionB); v != nil && v.State == SignInBusy {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("attempt not reserved before Microsoft answered")
		}
		time.Sleep(5 * time.Millisecond)
	}
	if h.m.BeginSignIn(context.Background(), msSessionB, synthName, "full") == nil {
		t.Fatal("another session started while the code was asked for")
	}
	h.m.CancelSignIn(msSessionA)
	close(hold)
	<-done
	time.Sleep(100 * time.Millisecond)
	if _, v := h.m.View(msSessionA); v != nil {
		t.Fatalf("cancelled attempt came back: %+v", v)
	}
	h.entra.mu.Lock()
	polls := h.entra.polls
	h.entra.mu.Unlock()
	if polls != 0 || len(h.m.store.names()) != 0 {
		t.Fatalf("cancelled attempt polled %d times or held a connection", polls)
	}
}

// Ending the session, cancelling or disconnecting while the cache is being
// written publishes nothing.
func TestMicrosoftSignInCancelledWhileCompleting(t *testing.T) {
	for _, how := range []string{"cancel", "session-end", "disconnect"} {
		t.Run(how, func(t *testing.T) {
			h := newSigninHarness(t)
			gate := filepath.Join(t.TempDir(), "gate")
			os.WriteFile(gate, nil, 0600)
			h.opMu.Lock()
			h.op.Tools = fakeToolsIn(t.TempDir(), "", gate)
			h.opMu.Unlock()
			if err := h.m.BeginSignIn(context.Background(), msSessionA, synthName, "full"); err != nil {
				t.Fatal(err)
			}
			deadline := time.Now().Add(5 * time.Second)
			for {
				if _, v := h.m.View(msSessionA); v != nil && v.State == SignInCompleting {
					break
				}
				if time.Now().After(deadline) {
					t.Fatal("never completing")
				}
				time.Sleep(5 * time.Millisecond)
			}
			switch how {
			case "cancel":
				h.m.CancelSignIn(msSessionA)
			case "session-end":
				h.m.EndSession(msSessionA)
			case "disconnect":
				if err := h.m.Disconnect(context.Background(), synthName); err != nil {
					t.Fatal(err)
				}
			}
			os.Remove(gate)
			time.Sleep(300 * time.Millisecond)
			if names := h.m.store.names(); len(names) != 0 {
				t.Fatalf("published after %s: %v", how, names)
			}
		})
	}
}

// A sign-in that would hold more connections than a reply can list fails;
// replacing a held one still works.
func TestMicrosoftHeldConnectionsAreBounded(t *testing.T) {
	h := newSigninHarness(t)
	for i := 0; i < maxHeldConnections; i++ {
		os.Mkdir(filepath.Join(h.state, "microsoft", fmt.Sprintf("p%d@example.test~%s", i, synthTenant)), 0700)
	}
	h.m.BeginSignIn(context.Background(), msSessionA, synthName, "full")
	if v := h.wait(t, msSessionA); v.State != SignInFailed {
		t.Fatalf("over the bound: %+v", v)
	}
	os.Remove(filepath.Join(h.state, "microsoft", fmt.Sprintf("p0@example.test~%s", synthTenant)))
	h.entra.mu.Lock()
	h.entra.polls = 0
	h.entra.mu.Unlock()
	h.m.BeginSignIn(context.Background(), msSessionA, synthName, "full")
	if v := h.wait(t, msSessionA); v.State != SignInDone {
		t.Fatalf("within the bound: %+v", v)
	}
}

// An operator's tool must be root's alone, down a root-owned chain.
func TestOperatorToolMustBeRoots(t *testing.T) {
	tools := fakeTools(t)
	op := integrationapps.MicrosoftOperator{Tools: tools}
	if _, ok := operatorTool(op, "ms-365-mcp-server"); ok && os.Geteuid() != 0 {
		t.Fatal("trusted a tool the test user owns")
	}
	if _, ok := operatorTool(integrationapps.MicrosoftOperator{Tools: map[string]string{"x": "/bin/sh"}}, "x"); !ok {
		t.Fatal("refused a root-owned tool")
	}
}

// A native process may rotate the connection's tokens while it runs, so a
// marker is on disk before it starts and goes only after a clean exit with
// its files synced. systemd's SIGTERM at a service stop is settled at the
// next start; a marker never reaped (the companion died), or one left by an
// earlier boot (the host went down), makes the connection unusable
// ("signin_required") until a fresh sign-in replaces it.
func TestMicrosoftUncertainRotationNeedsFreshSignIn(t *testing.T) {
	h := newSigninHarness(t)
	boot := "11111111-2222-4333-8444-555555555555"
	old := bootID
	bootID = func() string { return boot }
	t.Cleanup(func() { bootID = old })
	store := h.m.store
	marker := filepath.Join(h.state, "microsoft", synthName, microsoftRotation)
	signIn := func() msmcp.Binding {
		t.Helper()
		h.entra.mu.Lock()
		h.entra.polls = 0
		h.entra.mu.Unlock()
		h.m.BeginSignIn(context.Background(), msSessionA, synthName, "full")
		if v := h.wait(t, msSessionA); v.State != SignInDone {
			t.Fatalf("sign-in %+v", v)
		}
		if conns, _ := h.m.View(msSessionA); len(conns) != 1 || conns[0].State != ConnectionReady {
			t.Fatalf("after a sign-in %+v", conns)
		}
		b, err := store.resolver()(synthName)
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	uncertain := func(why string, b msmcp.Binding) {
		t.Helper()
		if store.rotation(synthName) != rotationUncertain {
			t.Fatalf("%s: rotation certain", why)
		}
		if _, err := store.resolver()(synthName); err == nil {
			t.Fatalf("%s: resolved", why)
		}
		if store.starting(b) == nil {
			t.Fatalf("%s: started", why)
		}
		if conns, _ := h.m.View(msSessionA); len(conns) != 1 || conns[0].State != ConnectionSignInRequired {
			t.Fatalf("%s: connections %+v", why, conns)
		}
		if _, err := newMicrosoftStore(h.state); err != nil || store.rotation(synthName) != rotationUncertain {
			t.Fatalf("%s: settled at start", why)
		}
	}
	b := signIn()

	// A clean exit clears the marker.
	if err := store.starting(b); err != nil {
		t.Fatal(err)
	}
	if got, err := os.ReadFile(marker); err != nil || string(got) != boot {
		t.Fatalf("marker %q %v", got, err)
	}
	if _, err := store.resolver()(synthName); err != nil {
		t.Fatal("a running connection did not resolve")
	}
	store.reaped(b, exited(t, "exit 0"), false)
	if _, err := os.Lstat(marker); err == nil {
		t.Fatal("marker stayed after a clean exit")
	}

	// systemd's SIGTERM at a service stop is settled at the next start.
	store.starting(b)
	store.reaped(b, exited(t, "kill -TERM $$"), false)
	if store.rotation(synthName) != rotationStopped {
		t.Fatal("a service stop was not recorded as one")
	}
	if err := store.starting(b); err != nil {
		t.Fatal("a stopped connection did not start again")
	}
	store.reaped(b, exited(t, "kill -TERM $$"), false)
	if _, err := newMicrosoftStore(h.state); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Lstat(marker); err == nil {
		t.Fatal("a service stop's marker was not settled at start")
	}

	// The slot's own SIGTERM is not a service stop.
	store.starting(b)
	store.reaped(b, exited(t, "kill -TERM $$"), true)
	uncertain("slot's SIGTERM", b)

	// The companion dies without reaping its child.
	b = signIn()
	store.starting(b)
	if _, err := newMicrosoftStore(h.state); err != nil {
		t.Fatal(err)
	}
	uncertain("companion died", b)

	// The host goes down while a native process runs, or after a stop.
	for _, end := range []string{"", "kill -TERM $$"} {
		b = signIn()
		store.starting(b)
		if end != "" {
			store.reaped(b, exited(t, end), false)
		}
		boot = "99999999-2222-4333-8444-555555555555"
		uncertain("host down "+end, b)
		boot = "11111111-2222-4333-8444-555555555555"
	}

	// An unreadable marker is uncertain too.
	b = signIn()
	store.starting(b)
	store.reaped(b, exited(t, "exit 0"), false)
	writeRotation(store.dir(synthName), boot)
	os.Chmod(marker, 0644)
	uncertain("unreadable", b)

	// Without the boot's identity nothing starts.
	b = signIn()
	boot = ""
	if store.starting(b) == nil {
		t.Fatal("started without a durable marker")
	}
	// A binding that is not a stored connection's is not marked.
	if err := store.starting(msmcp.Binding{Account: synthName, Dir: t.TempDir()}); err != nil {
		t.Fatal(err)
	}
}

// exited is how a shell ending with script was reaped.
func exited(t *testing.T, script string) *os.ProcessState {
	t.Helper()
	cmd := exec.Command("/bin/sh", "-c", script)
	_ = cmd.Run()
	return cmd.ProcessState
}

// A native process that crashed, or that the slot had to kill, may have
// lost a rotated token before its cache write: its connection needs a
// fresh sign-in, in this boot too. A reader never sees a half-written
// marker.
func TestMicrosoftAbnormalExitMakesRotationUncertain(t *testing.T) {
	h := newSigninHarness(t)
	old := bootID
	bootID = func() string { return "11111111-2222-4333-8444-555555555555" }
	t.Cleanup(func() { bootID = old })
	h.m.BeginSignIn(context.Background(), msSessionA, synthName, "full")
	if v := h.wait(t, msSessionA); v.State != SignInDone {
		t.Fatalf("sign-in %+v", v)
	}
	store := h.m.store
	b, err := store.resolver()(synthName)
	if err != nil {
		t.Fatal(err)
	}
	for _, script := range []string{"exit 3", "kill -KILL $$"} {
		os.Remove(filepath.Join(store.dir(synthName), microsoftRotation))
		if err := store.starting(b); err != nil {
			t.Fatal(err)
		}
		store.reaped(b, exited(t, script), false)
		if store.rotation(synthName) != rotationUncertain {
			t.Fatalf("%s left the rotation certain", script)
		}
		if _, err := store.resolver()(synthName); err == nil {
			t.Fatalf("%s: resolved", script)
		}
		if _, err := newMicrosoftStore(h.state); err != nil || store.rotation(synthName) != rotationUncertain {
			t.Fatalf("%s: settled at start", script)
		}
	}
	// Concurrent readers during a start see no marker or a whole one.
	os.Remove(filepath.Join(store.dir(synthName), microsoftRotation))
	stop := make(chan struct{})
	bad := make(chan int, 1)
	finished := make(chan struct{})
	go func() {
		defer close(finished)
		for {
			select {
			case <-stop:
				return
			default:
			}
			if r := store.rotation(synthName); r == rotationUncertain {
				select {
				case bad <- r:
				default:
				}
			}
		}
	}()
	for range 50 {
		store.starting(b)
		store.reaped(b, nil, false)
	}
	close(stop)
	<-finished
	select {
	case <-bad:
		t.Fatal("a reader saw an incomplete marker")
	default:
	}
}

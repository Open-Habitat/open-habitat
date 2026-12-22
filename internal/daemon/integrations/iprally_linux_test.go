//go:build linux

package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// iprallyFixture is a synthetic Pi for IPRally's MCP server. A file "mode"
// in the home changes what it does: "refresh" completes from a stored
// refresh token without a browser step, "host" shows an authorization
// address on another host. It writes only under its own $HOME, as Pi does.
func iprallyFixture(t *testing.T) Env {
	t.Helper()
	home := newHome(t)
	pi := filepath.Join(t.TempDir(), "pi")
	script := `#!/usr/bin/python3
import sys,json,pathlib,os,urllib.parse
home=pathlib.Path(os.environ['HOME'])
agent=home/'.pi/agent'
url='https://mcp.iprally.com/mcp'
mode=(home/'mode').read_text() if (home/'mode').exists() else ''
def load(n):
 p=agent/n
 return json.loads(p.read_text()) if p.exists() else {}
def save(n,d):
 p=agent/n;p.write_text(json.dumps(d));p.chmod(0o600)
if sys.argv[1:3]==['mcp','logout']:
 d=load('mcp-auth.json');d.pop('mcp__'+sys.argv[3]+'|'+url,None);save('mcp-auth.json',d);sys.exit(0)
if sys.argv[1:3]==['mcp','remove']:
 d=load('mcp.json');d['mcpServers'].pop(sys.argv[3],None);save('mcp.json',d);sys.exit(0)
assert os.environ.get('BROWSER')=='/bin/false' and 'builtin:mcp' in sys.argv
assert json.loads(input())=={'type':'prompt','message':'/mcp'}
print(json.dumps({'type':'response','command':'prompt','success':True}),flush=True)
msg=json.loads(input())['message']
assert msg.startswith('/mcp login ')
name=msg.split(' ',2)[2]
key='mcp__'+name+'|'+url
if mode=='refresh':
 d=load('mcp-auth.json');d[key]['tokens']['access_token']='renewed-'+name;d[key]['tokensExpireAt']=4102444800000;save('mcp-auth.json',d)
 print(json.dumps({'type':'extension_ui_request','method':'notify','message':'Signed in to MCP server "'+name+'".'}),flush=True)
 for _ in sys.stdin: pass
 sys.exit(0)
scope=load('mcp.json')['mcpServers'][name]['oauth']['scope']
host='auth.atlassian.com' if mode=='host' else 'login.iprally.com'
auth='https://'+host+'/authorize?'+urllib.parse.urlencode({'redirect_uri':'http://127.0.0.1:45680/callback/M-aqmDH-ODHi','state':'state-'+name,'scope':scope,'resource':url})
print(json.dumps({'type':'extension_ui_request','method':'notify','message':'Sign in:\n'+auth}),flush=True)
print(json.dumps({'type':'extension_ui_request','method':'input','id':'in'}),flush=True)
reply=json.loads(input())
q=urllib.parse.parse_qs(urllib.parse.urlparse(reply['value']).query)
assert q['state']==['state-'+name]
if q.get('error')==['access_denied']:
 print(json.dumps({'type':'extension_ui_request','method':'notify','notifyType':'error','message':'refused'}),flush=True)
else:
 d=load('mcp-auth.json');d[key]={'tokens':{'access_token':'secret-'+os.environ['HOME'],'refresh_token':'refresh-secret','scope':scope},'tokensExpireAt':4102444800000};save('mcp-auth.json',d)
 print(json.dumps({'type':'extension_ui_request','method':'notify','message':'Signed in to MCP server "'+name+'".'}),flush=True)
for _ in sys.stdin: pass
`
	if err := os.WriteFile(pi, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	return Env{Home: home, FixtureTools: true, Config: Config{Tools: map[string]string{"pi": pi}}}
}

func iprallySignIn(t *testing.T, env Env, address string) (string, Prompt, error) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	l, err := iprallyEntry.StartLogin(ctx, env, address)
	if err != nil {
		return "", Prompt{}, err
	}
	defer l.Cancel()
	p, err := l.Prompt(ctx)
	if err != nil {
		return "", p, err
	}
	if p.Completed {
		got, err := l.Wait(ctx)
		return got, p, err
	}
	if !validPrompt(PastedRedirect, p) {
		t.Fatal(p)
	}
	u, _ := url.Parse(p.AuthorizationURL)
	if err := l.Redirect(ctx, p.RedirectPrefix+"?state="+u.Query().Get("state")+"&code=c"); err != nil {
		t.Fatal(err)
	}
	got, err := l.Wait(ctx)
	return got, p, err
}

func writeIPRallyState(t *testing.T, home string, state any) {
	t.Helper()
	dir := filepath.Join(home, ".pi/agent")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	config := `{"mcpServers":{"` + iprallyServer + `":{"url":"` + iprallyURL + `","oauth":{"scope":"offline_access"}}}}`
	if err := os.WriteFile(filepath.Join(dir, "mcp.json"), []byte(config), 0600); err != nil {
		t.Fatal(err)
	}
	if state == nil {
		_ = os.Remove(filepath.Join(dir, "mcp-auth.json"))
		return
	}
	b, _ := json.Marshal(map[string]any{"mcp__" + iprallyServer + "|" + iprallyURL: state})
	if err := os.WriteFile(filepath.Join(dir, "mcp-auth.json"), b, 0600); err != nil {
		t.Fatal(err)
	}
}

// A sign-in writes IPRally's entry into the person's own Pi configuration,
// relays only IPRally's authorization address, and leaves the credential in
// Pi's own file of that home. The catalog lists one connection, read only.
func TestIPRallySignInConfiguresThePersonsOwnPi(t *testing.T) {
	env := iprallyFixture(t)
	got, p, err := iprallySignIn(t, env, "")
	if err != nil || got != iprallyServer {
		t.Fatal(got, err)
	}
	u, _ := url.Parse(p.AuthorizationURL)
	if u.Host != "login.iprally.com" || u.Path != "/authorize" || p.RedirectPrefix != "http://127.0.0.1:45680/callback/M-aqmDH-ODHi" {
		t.Fatal("unexpected authorization step", p)
	}
	config := filepath.Join(env.Home, ".pi/agent/mcp.json")
	info, err := os.Stat(config)
	if err != nil || info.Mode().Perm() != 0600 {
		t.Fatal("mcp.json is not the owner's alone", info, err)
	}
	var root struct {
		Servers map[string]struct {
			URL   string `json:"url"`
			OAuth struct {
				Scope              string `json:"scope"`
				ClientRegistration string `json:"clientRegistration"`
			} `json:"oauth"`
		} `json:"mcpServers"`
	}
	data, _ := os.ReadFile(config)
	if json.Unmarshal(data, &root) != nil || root.Servers[iprallyServer].URL != iprallyURL {
		t.Fatal(string(data))
	}
	if oauth := root.Servers[iprallyServer].OAuth; oauth.Scope != iprallyScopes || oauth.ClientRegistration != "dcr" {
		t.Fatal(oauth)
	}
	ip := iprallyEntry
	if accounts, err := ip.Accounts(env); err != nil || len(accounts) != 1 || accounts[0] != iprallyServer {
		t.Fatal(accounts, err)
	}
	services, grant := ip.CheckGrant(context.Background(), env, iprallyServer)
	if len(services) != 1 || services[0].ID != "patents" || services[0].State != StateOK || services[0].Access != AccessRead || grant == nil {
		t.Fatal(services, grant)
	}
	if s := ip.SignIn(env, iprallyServer); s == nil || !s.Renews || s.ExpiresAt != "2100-01-01T00:00:00Z" {
		t.Fatal(s)
	}
	// One connection per person: a second one is refused before Pi runs.
	if _, _, err := iprallySignIn(t, env, ""); !errors.Is(err, AlreadyConnected) {
		t.Fatal(err)
	}
	// There is no write level to ask for.
	if _, err := iprallyMCP.startLogin(context.Background(), env, iprallyServer, LevelFull); err == nil {
		t.Fatal("IPRally accepted a full-access level")
	}
	if err := ip.Remove(context.Background(), env, iprallyServer); err != nil {
		t.Fatal(err)
	}
	if accounts, _ := ip.Accounts(env); len(accounts) != 0 || readJSON(t, filepath.Join(env.Home, ".pi/agent/mcp-auth.json"))["mcp__"+iprallyServer+"|"+iprallyURL] != nil {
		t.Fatal("removal left the connection or its credential", accounts)
	}
}

// Each person's connection lives only in their own home. Another person's
// connected IPRally is not this person's account, grant or expiry, and a
// sign-in for one never writes into the other's files.
func TestIPRallyConnectionsDoNotCrossPeople(t *testing.T) {
	alice, bob := iprallyFixture(t), iprallyFixture(t)
	if got, _, err := iprallySignIn(t, alice, ""); err != nil || got != iprallyServer {
		t.Fatal(got, err)
	}
	ip := iprallyEntry
	if accounts, err := ip.Accounts(bob); err != nil || len(accounts) != 0 {
		t.Fatal("bob sees a connection", accounts, err)
	}
	if services, grant := ip.CheckGrant(context.Background(), bob, iprallyServer); grant != nil || services[0].State == StateOK {
		t.Fatal("bob's status reads alice's grant", services, grant)
	}
	if s := ip.SignIn(bob, iprallyServer); s != nil {
		t.Fatal("bob's status reads alice's expiry", s)
	}
	if _, err := os.Stat(filepath.Join(bob.Home, ".pi")); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("alice's sign-in wrote into bob's home", err)
	}
	// Bob's own sign-in gets his own credential, and alice's stays hers.
	if got, _, err := iprallySignIn(t, bob, ""); err != nil || got != iprallyServer {
		t.Fatal(got, err)
	}
	key := "mcp__" + iprallyServer + "|" + iprallyURL
	for _, env := range []Env{alice, bob} {
		var s struct {
			Tokens struct {
				Access string `json:"access_token"`
			} `json:"tokens"`
		}
		_ = json.Unmarshal(readJSON(t, filepath.Join(env.Home, ".pi/agent/mcp-auth.json"))[key], &s)
		if s.Tokens.Access != "secret-"+env.Home {
			t.Fatal("credential is not this person's own", env.Home, s.Tokens.Access)
		}
	}
}

// What Settings shows comes from Pi's stored state without refreshing it:
// a usable access, an ended access Pi can still renew (unverified, not
// refused), an ended access with no refresh token, and no access at all.
func TestIPRallyExpiryAndRenewalStates(t *testing.T) {
	env := Env{Home: newHome(t)}
	ip := iprallyEntry
	past, future := time.Now().Add(-time.Hour).UnixMilli(), time.Now().Add(time.Hour).UnixMilli()
	for _, tc := range []struct {
		name   string
		state  any
		want   ServiceState
		signIn *SignIn
	}{
		{"valid", map[string]any{"tokens": map[string]any{"access_token": "a", "refresh_token": "r", "scope": "offline_access"}, "tokensExpireAt": future}, StateOK, &SignIn{ExpiresAt: time.UnixMilli(future).UTC().Format(time.RFC3339), Renews: true}},
		{"ended, renewable", map[string]any{"tokens": map[string]any{"access_token": "a", "refresh_token": "r", "scope": "offline_access"}, "tokensExpireAt": past}, StateUnknown, &SignIn{ExpiresAt: time.UnixMilli(past).UTC().Format(time.RFC3339), Renews: true}},
		{"ended, no refresh", map[string]any{"tokens": map[string]any{"access_token": "a", "scope": "offline_access"}, "tokensExpireAt": past}, StateLoginExpired, &SignIn{ExpiresAt: time.UnixMilli(past).UTC().Format(time.RFC3339)}},
		// Pi drops tokens IPRally refused (invalid_grant), leaving the client.
		{"refused", map[string]any{"clientInformation": map[string]any{"client_id": "c"}}, StateLoginExpired, nil},
		{"never signed in", nil, StateLoginExpired, nil},
	} {
		writeIPRallyState(t, env.Home, tc.state)
		services, _ := ip.CheckGrant(context.Background(), env, iprallyServer)
		if services[0].State != tc.want {
			t.Fatalf("%s: state %q, want %q", tc.name, services[0].State, tc.want)
		}
		got := ip.SignIn(env, iprallyServer)
		if (got == nil) != (tc.signIn == nil) || got != nil && *got != *tc.signIn {
			t.Fatalf("%s: sign-in %+v, want %+v", tc.name, got, tc.signIn)
		}
	}
}

// A native entry Habitat would not sign in again (disabled, or switched to
// another authentication) never claims a renewal from its stored refresh
// token, since Settings could not carry one out.
func TestIPRallySignInIgnoresEntriesHabitatCannotRenew(t *testing.T) {
	env := Env{Home: newHome(t)}
	writeIPRallyState(t, env.Home, map[string]any{"tokens": map[string]any{"access_token": "a", "refresh_token": "r", "scope": "offline_access"}, "tokensExpireAt": time.Now().Add(-time.Hour).UnixMilli()})
	if iprallyEntry.SignIn(env, iprallyServer) == nil {
		t.Fatal("fixture: an ordinary entry should report its sign-in")
	}
	for _, extra := range []string{`"enabled":false`, `"headers":{"Authorization":"x"}`, `"auth":"bearer"`} {
		config := `{"mcpServers":{"` + iprallyServer + `":{"url":"` + iprallyURL + `","oauth":{"scope":"offline_access"},` + extra + `}}}`
		if err := os.WriteFile(filepath.Join(env.Home, ".pi/agent/mcp.json"), []byte(config), 0600); err != nil {
			t.Fatal(err)
		}
		if s := iprallyEntry.SignIn(env, iprallyServer); s != nil {
			t.Fatalf("%s: sign-in %+v", extra, s)
		}
	}
}

// Renewing a connection whose refresh token IPRally still accepts finishes
// without a browser step; one IPRally refuses shows its authorization step.
func TestIPRallyRenewalRefreshesOrAsksForSignIn(t *testing.T) {
	env := iprallyFixture(t)
	if _, _, err := iprallySignIn(t, env, ""); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(env.Home, "mode"), []byte("refresh"), 0600); err != nil {
		t.Fatal(err)
	}
	got, p, err := iprallySignIn(t, env, iprallyServer)
	if err != nil || got != iprallyServer || !p.Completed {
		t.Fatal("renewal did not finish from the refresh token", got, p, err)
	}
	if err := os.Remove(filepath.Join(env.Home, "mode")); err != nil {
		t.Fatal(err)
	}
	if got, p, err := iprallySignIn(t, env, iprallyServer); err != nil || got != iprallyServer || p.Completed {
		t.Fatal(got, p, err)
	}
}

// Only IPRally's authorization endpoint reaches the browser: an address on
// another host, even one another provider uses, fails the sign-in.
func TestIPRallyRelaysOnlyItsOwnAuthorizationHost(t *testing.T) {
	env := iprallyFixture(t)
	if err := os.WriteFile(filepath.Join(env.Home, "mode"), []byte("host"), 0600); err != nil {
		t.Fatal(err)
	}
	old := piOAuthStartWindow
	piOAuthStartWindow = 2 * time.Second
	t.Cleanup(func() { piOAuthStartWindow = old })
	_, _, err := iprallySignIn(t, env, "")
	var unavailable piOAuthUnavailable
	if !errors.As(err, &unavailable) || unavailable.class != piOAuthHost {
		t.Fatal(err)
	}
	// The abandoned new connection leaves no entry behind.
	if accounts, _ := iprallyEntry.Accounts(env); len(accounts) != 0 {
		t.Fatal(accounts)
	}
}

func TestIPRallyRegistrationPreservesNativeSettingsAndState(t *testing.T) {
	for _, tc := range []struct {
		name, entryExtra, oauth, state string
		migrate                        bool
	}{
		{"old default, no state", "", `{"scope":"offline_access"}`, "", true},
		{"old default, abandoned sign-in", "", `{"scope":"offline_access"}`, `{"codeVerifier":"pending","oauthState":"old"}`, true},
		{"old default, existing tokens", "", `{"scope":"offline_access"}`, `{"tokens":{"access_token":"synthetic","refresh_token":"synthetic-refresh"}}`, false},
		{"explicit registration", "", `{"scope":"offline_access","clientRegistration":"auto"}`, "", false},
		{"explicit credentials and callback", "", `{"clientId":"synthetic","clientSecret":"synthetic","callbackPort":49151}`, "", false},
		{"explicit scope", "", `{"scope":"example offline_access"}`, "", false},
		{"custom server settings", `,"transport":"streamable-http"`, `{"scope":"offline_access"}`, "", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			env := Env{Home: newHome(t)}
			dir := filepath.Join(env.Home, ".pi", "agent")
			if err := os.MkdirAll(dir, 0700); err != nil {
				t.Fatal(err)
			}
			config := `{"mcpServers":{"` + iprallyServer + `":{"url":"` + iprallyURL + `","oauth":` + tc.oauth + tc.entryExtra + `},"other":{"url":"https://mcp.example.test/mcp"}},"extra":true}`
			state := `{"other-key":{"tokens":{"access_token":"unrelated"}}`
			if tc.state != "" {
				state += `,"` + iprallyMCP.credentialKey(iprallyServer) + `":` + tc.state
			}
			state += `}`
			configPath, statePath := filepath.Join(dir, "mcp.json"), filepath.Join(dir, "mcp-auth.json")
			for path, content := range map[string]string{configPath: config, statePath: state} {
				if err := os.WriteFile(path, []byte(content), 0600); err != nil {
					t.Fatal(err)
				}
			}
			if got, created, _, err := iprallyMCP.configure(context.Background(), env, iprallyServer, ""); err != nil || created || got != iprallyServer {
				t.Fatal(got, created, err)
			}
			if after, err := os.ReadFile(statePath); err != nil || string(after) != state {
				t.Fatal("configure wrote native credentials", err)
			}
			if !tc.migrate {
				if after, err := os.ReadFile(configPath); err != nil || string(after) != config {
					t.Fatal("configure changed existing settings", err)
				}
				return
			}
			root, servers, err := iprallyMCP.config(env)
			if err != nil || string(root["extra"]) != "true" || !json.Valid(servers["other"]) || !strings.Contains(string(servers["other"]), "https://mcp.example.test/mcp") {
				t.Fatal("configure lost unrelated settings", err)
			}
			var entry struct{ OAuth map[string]string }
			if err := json.Unmarshal(servers[iprallyServer], &entry); err != nil || entry.OAuth["clientRegistration"] != "dcr" || entry.OAuth["scope"] != iprallyScopes {
				t.Fatal("legacy default was not migrated", err)
			}
		})
	}
}

func TestIPRallySkillSaysWhatItIsAndIsNot(t *testing.T) {
	body := iprallyEntry.Skill(Env{Home: newHome(t)}, iprallyServer).Body
	for _, want := range []string{"`" + iprallyServer + "`", "`searchPatents`", "`booleanSearch`", "`getPatentDocument`", "`readIprallyDoc`", "never a legal opinion", "this connection's Settings card to renew", "`sendFeedback`", "rate limit"} {
		if !strings.Contains(body, want) {
			t.Fatalf("skill lacks %q", want)
		}
	}
}

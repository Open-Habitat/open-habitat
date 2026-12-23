//go:build linux

package integrations

import (
	"context"
	"net/http"
	"net/netip"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
)

// otherAccount is a connected provider the mail rule does not concern.
type otherAccount struct{}

func (otherAccount) Provider() Provider             { return Google }
func (otherAccount) Login() LoginKind               { return PastedRedirect }
func (otherAccount) Services() []string             { return []string{"drive"} }
func (otherAccount) Available(Env) bool             { return true }
func (otherAccount) Accounts(Env) ([]string, error) { return []string{"other@example.test"}, nil }
func (otherAccount) Check(context.Context, Env, string) []Service {
	return []Service{{ID: "drive", State: StateOK}}
}
func (otherAccount) Remove(context.Context, Env, string) error { return nil }
func (otherAccount) Skill(Env, string) SkillAccount {
	return SkillAccount{Label: "files", Kinds: []string{"files"}, Body: "Synthetic."}
}

// The real curl and himalaya entries against a synthetic iCloud: off, nothing
// is asked of the servers or changed in the home, agents' guidance keeps only
// the other provider, and on again the same accounts work without a sign-in.
func TestMailRulePausesAccountsAndKeepsThem(t *testing.T) {
	curl, err := exec.LookPath("curl")
	if err != nil {
		t.Fatal("native curl test prerequisite missing")
	}
	const secret = "abcd-efgh-ijkl-mnop"
	f, ca := newFakeICloud(t, secret)
	extraToolEnv = []string{"CURL_CA_BUNDLE=" + ca}
	defer func() { extraToolEnv = nil }()
	home := newHome(t)
	var allowed atomic.Bool
	allowed.Store(true)
	env := Env{Home: home, Config: Config{Tools: map[string]string{"curl": curl, "himalaya": fakeHimalaya(t)}}, FixtureTools: true, Resolve: localhostResolver(netip.MustParseAddr("127.0.0.1")), MailAccounts: allowed.Load}
	entries := []Entry{&himalaya{}, &dav{CalDAV}, &dav{CardDAV}, otherAccount{}}
	start := func() (*Catalog, http.Handler, func()) {
		c := New(env, entries, nil, WithAppleHosts(appleTestHosts(f)))
		c.Start(context.Background())
		return c, c.Handler(allow), c.Stop
	}
	c, h, stop := start()
	if code, out, _ := call(t, h, "POST", AccountsPath, "", appleConnect([]string{"mail", "calendar", "contacts"}, secret, "person@icloud.com")); code != 200 || len(accountsOf(t, out)) != 3 {
		t.Fatalf("connect: %d %v", code, out)
	}
	files := func() string {
		var b strings.Builder
		for _, dir := range []string{himalayaDir, (&dav{CalDAV}).dir(), (&dav{CardDAV}).dir()} {
			entries, _ := os.ReadDir(filepath.Join(home, dir))
			for _, e := range entries {
				data, _ := os.ReadFile(filepath.Join(home, dir, e.Name()))
				b.WriteString(e.Name() + "\n" + string(data))
			}
		}
		return b.String()
	}
	requests := func() int {
		f.mu.Lock()
		defer f.mu.Unlock()
		n := 0
		for _, seen := range f.seen {
			n += seen
		}
		return n
	}
	skill := func() string {
		b, _ := os.ReadFile(filepath.Join(home, SkillDir, "SKILL.md"))
		return string(b)
	}
	mailStates := func(out map[string]any) map[string]string {
		states := map[string]string{}
		for _, a := range accountsOf(t, out) {
			states[a["provider"].(string)] = a["services"].([]any)[0].(map[string]any)["state"].(string)
		}
		return states
	}
	before, guidance := files(), skill()
	if !strings.Contains(guidance, "person@icloud.com") {
		t.Fatal("the accounts are not in the guidance to begin with")
	}

	allowed.Store(false)
	asked := requests()
	code, list, _ := call(t, h, "GET", ListPath, "", nil)
	states := mailStates(list)
	if code != 200 || len(states) != 4 || states["google"] != "ok" {
		t.Fatalf("paused list: %d %v", code, states)
	}
	for _, p := range []string{"imap", "caldav", "carddav"} {
		if states[p] != string(StatePaused) {
			t.Errorf("%s is %s", p, states[p])
		}
	}
	for _, p := range list["providers"].([]any) {
		p := p.(map[string]any)
		if mailProvider(Provider(p["id"].(string))) != (p["unavailable_reason"] == siteRule) {
			t.Errorf("provider %v", p)
		}
	}
	for name, in := range map[string]map[string]any{
		"mail":     imapAccount("second@example.test", secret),
		"calendar": {"action": "connect", "provider": "caldav", "address": "second@example.test", "url": "https://caldav.icloud.localhost:" + f.port + "/", "username": "second", "password": secret},
		"iCloud":   {"action": "password", "provider": "apple", "address": "person@icloud.test", "password": secret},
		"renewal":  {"action": "password", "provider": "carddav", "address": "person@icloud.test", "password": secret},
	} {
		if code, out, _ := call(t, h, "POST", AccountsPath, "", in); code != 409 || errorCode(out) != string(CapabilityOff) {
			t.Errorf("%s: %d %v", name, code, out)
		}
	}
	if requests() != asked || files() != before {
		t.Fatal("a paused account was used or changed")
	}
	if s := skill(); strings.Contains(s, "icloud") || !strings.Contains(s, "other@example.test") {
		t.Fatalf("guidance while paused:\n%s", s)
	}

	// A daemon that starts while the rule is off, and one it is lifted under.
	stop()
	c, h, stop = start()
	defer func() { stop() }()
	if s := skill(); strings.Contains(s, "icloud") {
		t.Fatal("a restart advertised the paused accounts")
	}
	allowed.Store(true)
	c.followMailRule()
	if skill() != guidance || files() != before {
		t.Fatal("lifting the rule did not restore the same accounts")
	}
	_, list, _ = call(t, h, "GET", ListPath, "", nil)
	if states := mailStates(list); len(states) != 4 || states["imap"] != "ok" || states["caldav"] != "ok" || states["carddav"] != "ok" {
		t.Fatalf("after the rule: %v", states)
	}

	allowed.Store(false)
	if code, out, _ := call(t, h, "DELETE", AccountsPath, "", map[string]any{"action": "remove", "provider": "apple", "address": "person@icloud.test", "delete_directories": false}); code != 200 || files() != "" {
		t.Fatalf("a paused account could not be removed: %d %v", code, out)
	}
}

// The rule changes while the server is still checking the password.
func TestMailRuleStopsAPendingConnection(t *testing.T) {
	home := newHome(t)
	looks := 0
	env := Env{Home: home, Config: Config{Tools: map[string]string{"himalaya": fakeHimalaya(t)}}, FixtureTools: true, MailAccounts: func() bool { looks++; return looks < 2 }}
	h := New(env, []Entry{&himalaya{}}, nil).Handler(allow)
	if code, out, _ := call(t, h, "POST", AccountsPath, "", imapAccount("person@example.test", "synthetic")); code != 409 || errorCode(out) != string(CapabilityOff) {
		t.Fatalf("completed after the rule changed: %d %v", code, out)
	}
	if left, _ := os.ReadDir(filepath.Join(home, himalayaDir)); len(left) != 0 {
		t.Fatalf("left %v", left)
	}
}

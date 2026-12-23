//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

const localOwner = "local:abcdefghijklmnopqrstuvwxyz"

// localDaemon is a local person's daemon as a first login reaches it: the
// three site key routes, and nothing else.
type localDaemon struct {
	mu     sync.Mutex
	own    bool // the person's Pi already holds a credential of their own
	fail   bool // answer 503 after acting
	posted map[string]map[string]any
}

// lockedLog is a log the test reads while the speech and search gives, which
// run after the login has answered, may still be writing to it.
type lockedLog struct {
	mu sync.Mutex
	b  bytes.Buffer
}

func (l *lockedLog) Write(p []byte) (int, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.b.Write(p)
}

func (l *lockedLog) String() string {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.b.String()
}

func (d *localDaemon) got(path string) map[string]any {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.posted[path]
}

// localFirstLogin is the access harness with a site that has all three keys
// and default repositories, and the daemon of a local person whose account
// was just created.
func localFirstLogin(t *testing.T) (*accessHarness, *localDaemon, Identity, *lockedLog) {
	t.Helper()
	x := newAccessHarness(t)
	logs := &lockedLog{}
	x.captureKeyLogs(t, logs)
	dir, err := os.MkdirTemp("", "fl")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(dir) })
	target := Identity{Provider: "local", Subject: localOwner, UID: os.Getuid(), Username: "owner", Socket: "/run/open-habitat/users/owner/daemon.sock"}
	d := &localDaemon{posted: map[string]map[string]any{}}
	ln, err := net.Listen("unix", filepath.Join(dir, "owner"))
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		if r.Method != http.MethodPost || json.NewDecoder(r.Body).Decode(&body) != nil {
			w.WriteHeader(400)
			return
		}
		d.mu.Lock()
		defer d.mu.Unlock()
		d.posted[r.URL.Path] = body
		if d.fail {
			w.WriteHeader(503)
			return
		}
		outcome := "seeded"
		if d.own && r.URL.Path == siteKeyDaemonPath {
			outcome = "kept"
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "outcome": outcome})
	})}
	go srv.Serve(ln)
	t.Cleanup(func() { srv.Close() })
	x.auth.snapshotDial = func(ctx context.Context, path string) (net.Conn, error) {
		if path != target.Socket {
			t.Errorf("dialed %s", path)
		}
		return (&net.Dialer{}).DialContext(ctx, "unix", filepath.Join(dir, "owner"))
	}
	if _, e := x.auth.updateOnboardingFor("", 0, onboardingDocument{Repositories: onboardingRepositories{Mode: "auto", Defaults: []string{"example-org/app"}}, Integrations: []onboardingIntegration{}, AIAccount: onboardingAIAccount{Offer: "all"}}); e != nil {
		t.Fatal(e)
	}
	if _, _, e := x.auth.setSiteKey("", "openai", openaiKey, false); e != nil {
		t.Fatal(e)
	}
	x.installServiceKey(t, "site-soniox-key.json", map[string]any{"region": "eu", "key": siteSoniox})
	x.installServiceKey(t, "site-search-key.json", map[string]any{"backend": "brave", "key": siteBrave})
	return x, d, target, logs
}

func waitFor(t *testing.T, what string, done func() bool) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for !done() {
		if time.Now().After(deadline) {
			t.Fatal(what)
		}
		time.Sleep(20 * time.Millisecond)
	}
}

// A local person's first login (ADR 0041) has no GitHub token. It gives
// the site's AI, speech and search keys through the gateway's own daemon
// routes, records that no default repository was imported, and never calls
// the token handoff or the provider's repository check.
func TestLocalFirstLoginGivesTheSiteKeysWithoutAToken(t *testing.T) {
	x, d, target, logs := localFirstLogin(t)
	if e := x.auth.firstLoginWithoutToken(context.Background(), target); e != nil {
		t.Fatal(e)
	}
	ai := d.got(siteKeyDaemonPath)
	if ai["action"] != "seed" || ai["provider"] != "openai" || ai["key"] != openaiKey {
		t.Fatalf("AI key request %v", ai)
	}
	waitFor(t, "the speech key was not given", func() bool { return d.got(speechDaemonPath)["key"] == siteSoniox })
	waitFor(t, "the search key was not given", func() bool { return d.got(searchDaemonPath)["key"] == siteBrave })
	// No request carries who the person is: the daemon is theirs by its
	// socket alone.
	for _, path := range []string{siteKeyDaemonPath, speechDaemonPath, searchDaemonPath} {
		if b, _ := json.Marshal(d.got(path)); strings.Contains(string(b), localOwner) || strings.Contains(string(b), "owner") {
			t.Errorf("%s named the person: %s", path, b)
		}
	}
	if x.sink.calls != 0 {
		t.Fatal("a token handoff was made")
	}
	receipt, ok := x.auth.receiptFor(localOwner)
	if !ok || receipt.Mode != "auto" || receipt.Defaults == nil || len(receipt.Defaults) != 0 || receipt.AIKey != "seeded" || !validReceipt(localOwner, receipt) {
		t.Fatalf("receipt %+v %v", receipt, ok)
	}
	// The site's defaults are never this person's: nothing is imported,
	// and the gateway adds nothing to their repository list.
	view := personOnboarding(x.auth.onboardingCopy(t), &receipt, siterules.Unlimited())
	if len(view.Repositories.Imports) != 0 || !view.AIKeySeeded || x.auth.catalogQuery(localOwner) != "" {
		t.Fatalf("person view %+v, catalog %q", view, x.auth.catalogQuery(localOwner))
	}
	// The copy is on the site's record, so a later key replaces it.
	if c := x.auth.keys.CopyView(localOwner); c == nil || !c.Current || c.Provider != "openai" {
		t.Fatalf("copy %+v", c)
	}
	// Logged as a first login's seed, not as root's or an administrator's give.
	if seen := logs.String(); !strings.Contains(seen, `"event":"site_ai_key_seed"`) || strings.Contains(seen, openaiKey) || strings.Contains(seen, `"event":"site_ai_key_give"`) {
		t.Fatalf("log: %s", seen)
	}
	// The record survives a restart, in the administration file.
	x.restart()
	if again, ok := x.auth.receiptFor(localOwner); !ok || again.AIKey != "seeded" {
		t.Fatalf("receipt after restart %+v %v", again, ok)
	}
}

func (a *Auth) onboardingCopy(t *testing.T) onboardingConfig {
	t.Helper()
	c, ok := a.onboardingView()
	if !ok {
		t.Fatal("no onboarding configuration")
	}
	return c
}

// The record says what became of the AI key in the receipt's own words.
func TestLocalFirstLoginRecordsWhatBecameOfTheAIKey(t *testing.T) {
	for name, c := range map[string]struct {
		arrange func(*accessHarness, *localDaemon)
		want    string
		copied  bool
		asked   bool
	}{
		"the person's own credential stays": {func(_ *accessHarness, d *localDaemon) { d.own = true }, "already_present", false, true},
		"no answer":                         {func(_ *accessHarness, d *localDaemon) { d.fail = true }, "unknown", true, true},
		"daemon not reached": {func(x *accessHarness, _ *localDaemon) {
			x.auth.snapshotDial = func(context.Context, string) (net.Conn, error) { return nil, os.ErrNotExist }
		}, "failed", false, false},
		"no key offered": {func(x *accessHarness, _ *localDaemon) {
			if _, _, e := x.auth.deleteSiteKey("", "all", false); e != nil {
				x.t.Fatal(e)
			}
		}, "not_offered", false, false},
	} {
		t.Run(name, func(t *testing.T) {
			x, d, target, _ := localFirstLogin(t)
			x.t = t
			c.arrange(x, d)
			if e := x.auth.firstLoginWithoutToken(context.Background(), target); e != nil {
				t.Fatal(e)
			}
			receipt, ok := x.auth.receiptFor(localOwner)
			if !ok || receipt.AIKey != c.want || len(receipt.Defaults) != 0 {
				t.Fatalf("receipt %+v %v", receipt, ok)
			}
			if got := x.auth.keys.CopyView(localOwner) != nil; got != c.copied {
				t.Fatalf("copy recorded %v, want %v", got, c.copied)
			}
			if got := d.got(siteKeyDaemonPath) != nil; got != c.asked {
				t.Fatalf("daemon asked %v, want %v", got, c.asked)
			}
			if x.sink.calls != 0 {
				t.Fatal("a token handoff was made")
			}
		})
	}
}

// A GitHub person's first login is as it was: the token handoff, made once.
func TestGitHubFirstLoginStillHandsTheTokenOver(t *testing.T) {
	x, d, _, _ := localFirstLogin(t)
	x.broker.runtime["44"] = "admitted"
	x.broker.unbound = map[string]bool{"44": true}
	x.broker.routes["44"] = BrokerRoute{UID: uint32(os.Getuid()), Username: "owner", Socket: "/run/open-habitat/users/owner/daemon.sock"}
	if x.login("44", "carol") == nil {
		t.Fatal("carol's sign-in")
	}
	if x.sink.calls != 1 || x.sink.id != "44" || x.sink.token == "" {
		t.Fatalf("handoff calls %d for %q", x.sink.calls, x.sink.id)
	}
	// The plain sink carries no seed, so the AI key goes nowhere, as before.
	if d.got(siteKeyDaemonPath) != nil {
		t.Fatal("a GitHub person's AI key left the handoff")
	}
	if r, ok := x.auth.receiptFor("44"); !ok || r.AIKey != "failed" {
		t.Fatalf("receipt %+v %v", r, ok)
	}
}

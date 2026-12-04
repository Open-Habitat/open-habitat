//go:build linux

package transport

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/user"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/gateway"
)

const localSubject = "local:abcdefghijklmnopqrstuvwxyz"

// The daemon's configuration names a person from either sign-in source
// (ADR 0041), and its provider must be that subject's own.
func TestConfigurationSubjectForms(t *testing.T) {
	u, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	for _, c := range []struct {
		provider, subject string
		ok                bool
		qualified         string
	}{
		{"github", "42", true, "github:42"},
		{"github", "18446744073709551615", true, "github:18446744073709551615"},
		{"local", localSubject, true, localSubject},
		{"github", localSubject, false, ""},
		{"local", "42", false, ""},
		{"local", "abcdefghijklmnopqrstuvwxyz", false, ""},
		{"local", "local:ABCDEFGHIJKLMNOPQRSTUVWXYZ", false, ""},
		{"local", "local:abcdefghijklmnopqrstuvwxy", false, ""},
		{"github", "042", false, ""},
		{"github", "0", false, ""},
		{"github", "github:42", false, ""},
		{"github", "18446744073709551616", false, ""},
		{"oidc", "oidc:abcdefghijklmnopqrstuvwxyz", false, ""},
		{"", "42", false, ""},
		{"", "", false, ""},
	} {
		cfg := Config{GatewayUID: os.Geteuid(), UID: os.Geteuid(), Username: u.Username, Home: u.HomeDir, Socket: "/var/empty/daemon.sock", Provider: c.provider, Subject: c.subject}
		if got := validate(cfg, true) == nil; got != c.ok {
			t.Errorf("provider %q subject %q: accepted %v, want %v", c.provider, c.subject, got, c.ok)
		}
		if c.ok && cfg.QualifiedSubject() != c.qualified {
			t.Errorf("subject %q: qualified %q, want %q", c.subject, cfg.QualifiedSubject(), c.qualified)
		}
	}
}

// The handoff carries a GitHub sign-in's token, so it refuses a local
// person on both sides before anything is dialed or consumed.
func TestHandoffIsAGitHubPersonsOnly(t *testing.T) {
	_, _, m, calls := fixture(t)
	sink := Sink{testPath: true}
	local := m
	local.Provider, local.Subject = "local", localSubject
	for name, id := range map[string]gateway.Identity{"local": local, "local as github": {Provider: "github", Subject: localSubject, UID: m.UID, Username: m.Username, Socket: m.Socket}} {
		if _, e := sink.Deliver(context.Background(), id, id.Subject, "sentinel-secret"); e == nil {
			t.Fatalf("%s identity delivered", name)
		}
		if _, e := sink.DeliverReplacing(context.Background(), id, id.Subject, "sentinel-secret"); e == nil {
			t.Fatalf("%s identity delivered a reconnect", name)
		}
	}
	if calls.Load() != 0 {
		t.Fatal("a refused handoff reached the daemon")
	}
	b := payload(m, "0123456789abcdef0123456789abcdef")
	for _, bad := range [][]byte{
		replaceJSON(b, `"provider":"github"`, `"provider":"local"`),
		replaceJSON(b, `"subject":"42"`, `"subject":"`+localSubject+`"`),
		replaceJSON(replaceJSON(b, `"provider":"github"`, `"provider":"local"`), `"subject":"42"`, `"subject":"`+localSubject+`"`),
	} {
		if _, e := decode(bad); e == nil {
			t.Fatalf("decoded %s", bad)
		}
		if got := send(t, m, bad); got == 200 {
			t.Fatalf("accepted %s", bad)
		}
	}
	if calls.Load() != 0 {
		t.Fatal("a refused handoff was consumed")
	}
	if _, e := sink.Deliver(context.Background(), m, "42", "sentinel-secret"); e != nil || calls.Load() != 1 {
		t.Fatal("the GitHub handoff stopped working", e)
	}
}

func replaceJSON(b []byte, old, new string) []byte {
	return bytes.Replace(b, []byte(old), []byte(new), 1)
}

// A local person's daemon serves the same listener as anyone's, and nothing
// reaches it through the handoff: there is no GitHub sign-in whose token,
// plan or seed it could carry (ADR 0041). The site's keys reach the person
// by the gateway's own daemon routes.
func TestLocalPersonsDaemonRefusesEveryHandoff(t *testing.T) {
	u, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(shortDir(t), "sock")
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = ln.Close() })
	cfg := Config{GatewayUID: os.Getuid(), UID: os.Geteuid(), Username: u.Username, Home: u.HomeDir, Socket: path, Provider: "local", Subject: localSubject}
	s, err := newServer(cfg, func(context.Context, string, bool) (bool, error) {
		t.Error("a handoff was consumed")
		return false, nil
	}, true)
	if err != nil {
		t.Fatal("no server for a local person", err)
	}
	s.SetPlanConsumer(func(context.Context, Plan) []PlanOutcome {
		t.Error("a plan was consumed")
		return nil
	})
	s.SetSeedConsumer(func(context.Context, Seed) string {
		t.Error("a seed was consumed")
		return "failed"
	})
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	go func() { _ = s.Serve(ctx, ln) }()
	m := gateway.Identity{Provider: "local", Subject: localSubject, UID: cfg.UID, Username: cfg.Username, Socket: path}
	seed := &Seed{Provider: "openai", Key: "sk-" + strings.Repeat("a", 40)}
	plan := &Plan{Mode: "auto", Defaults: []string{"example-org/app"}}
	for i, r := range []request{
		{1, "", "local", localSubject, m.UID, m.Username, "sentinel-secret", nil, nil, false},
		{1, "", "local", localSubject, m.UID, m.Username, "sentinel-secret", plan, seed, false},
		{1, "", "local", localSubject, m.UID, m.Username, "", nil, seed, false},
		{1, "", "local", localSubject, m.UID, m.Username, "sentinel-secret", nil, nil, true},
		{1, "", "github", "42", m.UID, m.Username, "sentinel-secret", nil, nil, false},
		{1, "", "github", localSubject, m.UID, m.Username, "sentinel-secret", nil, seed, false},
	} {
		r.Nonce = fmt.Sprintf("%032x", i+1)
		b, err := json.Marshal(r)
		if err != nil {
			t.Fatal(err)
		}
		if got := send(t, m, b); got != http.StatusBadRequest {
			t.Errorf("handoff %d answered %d: %s", i, got, b)
		}
	}
	sink := Sink{testPath: true}
	if _, e := sink.DeliverFirst(context.Background(), m, m.Subject, "sentinel-secret", gateway.FirstLogin{Seed: &gateway.SiteKeySeed{Provider: seed.Provider, Key: seed.Key}}); e == nil {
		t.Error("a first login was delivered")
	}
}

//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os/exec"
	"os/user"
	"strconv"
	"testing"

	"github.com/open-habitat/open-habitat/internal/testpython"
	"github.com/open-habitat/open-habitat/internal/transport"
)

const localSubject = "local:abcdefghijklmnopqrstuvwxyz"

func localConfig(t *testing.T) transport.Config {
	t.Helper()
	u, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	uid, _ := strconv.Atoi(u.Uid)
	return transport.Config{GatewayUID: uid, UID: uid, Username: u.Username, Home: u.HomeDir, Provider: "local", Subject: localSubject, Socket: "/run/open-habitat/users/" + u.Username + "/daemon.sock"}
}

// The daemon of a person who did not sign in through GitHub (ADR 0041)
// starts like any other: its native adapter exists and holds no GitHub
// connection, so nothing about the first login waits for a token.
func TestLocalPersonsDaemonHasItsNativeAdapter(t *testing.T) {
	cfg := localConfig(t)
	server, adapter, err := NewNativeHandoff(cfg)
	if err != nil || server == nil || adapter == nil {
		t.Fatal("no native handoff for a local person", err)
	}
	if got := adapter.ObservedConnection(context.Background()); got.State != "disconnected" || got.Login != "" {
		t.Fatalf("observation %+v", got)
	}
	cfg.Provider = "github"
	if _, _, err := NewNativeHandoff(cfg); err == nil {
		t.Fatal("a local subject was served as a GitHub person")
	}
}

// Their snapshot follows the contract, names their sign-in source and never
// shows the id as a name.
func TestLocalPersonsSnapshot(t *testing.T) {
	cfg := localConfig(t)
	_, adapter, err := NewNativeHandoff(cfg)
	if err != nil {
		t.Fatal(err)
	}
	h := snapshotHandlerWithStatus(cfg, func(*http.Request) bool { return true }, func(transport.Config) Discovery { return Discovery{State: "empty"} }, func(transport.Config) ([]nativeSession, bool, error) { return nil, true, nil }, t.TempDir(), adapter.ObservedConnection)
	r := httptest.NewRequest("GET", "http://unix/api/v1/snapshot", nil)
	r.RequestURI = SnapshotPath
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 200 {
		t.Fatalf("status %d: %s", w.Code, w.Body.String())
	}
	cmd := exec.Command(testpython.Validator(t), "-c", `import sys,runpy,json; m=runpy.run_path('../../scripts/validate-contracts.py'); m['Draft202012Validator'](m['schemas']['snapshot.schema.json'],registry=m['registry'],format_checker=m['format_checker']).validate(json.load(sys.stdin))`)
	cmd.Stdin = bytes.NewReader(w.Body.Bytes())
	if out, e := cmd.CombinedOutput(); e != nil {
		t.Fatalf("schema: %s: %v", out, e)
	}
	var doc struct {
		Identity struct {
			ID   string `json:"web_identity_id"`
			Name string `json:"display_name"`
		} `json:"identity"`
		Auth struct {
			Provider string         `json:"provider"`
			Account  string         `json:"provider_account_id"`
			GitHub   map[string]any `json:"native_github"`
		} `json:"auth"`
	}
	if e := json.Unmarshal(w.Body.Bytes(), &doc); e != nil {
		t.Fatal(e)
	}
	if doc.Identity.ID != opaque("wid_", localSubject) || doc.Identity.Name != cfg.Username {
		t.Errorf("identity %+v", doc.Identity)
	}
	if doc.Auth.Provider != "local" || doc.Auth.Account != localSubject || len(doc.Auth.GitHub) != 1 || doc.Auth.GitHub["state"] != "disconnected" {
		t.Errorf("auth %+v", doc.Auth)
	}
	if bytes.Contains(w.Body.Bytes(), []byte("GitHub user")) {
		t.Error("a local person is named as a GitHub user")
	}
}

// What the daemon does with the person's GitHub account stays closed: a gh
// login the person made in their own terminal answers with a GitHub id,
// which is never a local subject.
func TestLocalPersonHasNoBoundGitHubUser(t *testing.T) {
	cfg := localConfig(t)
	gh := func(context.Context, ...string) ([]byte, error) {
		return []byte(`{"id":42,"login":"alice","name":"Alice"}`), nil
	}
	if login, ok := boundGitHubUser(context.Background(), cfg, gh); ok || login != "" {
		t.Errorf("bound GitHub user %q %v", login, ok)
	}
	if name, email, emails, ok := gitProfile(context.Background(), gh, cfg.Subject); ok || name != "" || email != "" || emails != nil {
		t.Errorf("git profile %q %q %v %v", name, email, emails, ok)
	}
	cfg.Provider, cfg.Subject = "github", "42"
	if login, ok := boundGitHubUser(context.Background(), cfg, gh); !ok || login != "alice" {
		t.Errorf("the GitHub person's own login: %q %v", login, ok)
	}
}

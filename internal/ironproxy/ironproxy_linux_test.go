//go:build linux

package ironproxy

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// stateDir is a state directory the way Prepare leaves it, with iron's
// management port answered by fake.
func stateDir(t *testing.T, fake http.Handler) (Dir, *Store) {
	t.Helper()
	root := t.TempDir()
	dir := Dir(filepath.Join(root, "iron"))
	if err := os.MkdirAll(filepath.Join(string(dir), "keys"), 0700); err != nil {
		t.Fatal(err)
	}
	mgmt := "127.0.0.1:1"
	if fake != nil {
		srv := httptest.NewServer(fake)
		t.Cleanup(srv.Close)
		mgmt = strings.TrimPrefix(srv.URL, "http://")
	}
	l, _ := json.Marshal(listenAddrs{Tunnel: "127.0.0.1:2", Management: mgmt})
	must(t, writeFile(dir.listen(), l))
	must(t, writeFile(dir.mgmtToken(), []byte("management-secret")))
	return dir, NewStore(string(dir))
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func site(t *testing.T, dir Dir, backend string) {
	t.Helper()
	b, _ := json.Marshal(map[string]any{"version": 1, "backend": backend, "key": "SITE-KEY-0123456789", "set_at": "2026-12-11T00:00:00Z"})
	must(t, writeFile(dir.SitePath(), b))
}

// A route exists for exactly the people whose token has a key behind it, the
// person's own key wins over the site's, and a route never names a host or
// header other than the search provider's.
func TestRenderRoutesFollowKeys(t *testing.T) {
	dir, store := stateDir(t, nil)
	tokens := map[string]string{"alice": TokenPrefix + "aaaa", "bob": TokenPrefix + "bbbb", "carol": TokenPrefix + "cccc"}
	must(t, dir.writeTokens(tokens))
	must(t, writeFile(dir.own("alice"), []byte("ALICE-OWN-KEY-0123456")))
	site(t, dir, "brave")
	cfg, err := dir.Render()
	must(t, err)
	got := string(cfg)
	for _, want := range []string{
		`{type: file, path: "` + dir.own("alice") + `"}`,
		`{type: file, path: "` + dir.SitePath() + `", json_key: key}`,
		`proxy_value: "` + tokens["alice"] + `"`, `proxy_value: "` + tokens["bob"] + `"`, `proxy_value: "` + tokens["carol"] + `"`,
	} {
		if !strings.Contains(got, want) {
			t.Fatalf("config lacks %s:\n%s", want, got)
		}
	}
	// alice's route reads her file, not the site's; bob and carol read the site's.
	if strings.Count(got, "json_key: key") != 2 || strings.Count(got, `host: "`+SearchHost+`"`) != 3 || strings.Count(got, "require_tls: true") != 3 {
		t.Fatalf("routes are not exactly three host-scoped TLS-only swaps:\n%s", got)
	}
	if strings.Contains(got, "ALICE-OWN-KEY") || strings.Contains(got, "SITE-KEY") {
		t.Fatalf("a key value is in the configuration:\n%s", got)
	}

	// Without the site's key, only alice has a route. A site record for a
	// service whose host the routes do not name has none either.
	for _, backend := range []string{"staan", ""} {
		if backend == "" {
			must(t, os.Remove(dir.SitePath()))
		} else {
			site(t, dir, backend)
		}
		cfg, err = dir.Render()
		must(t, err)
		got = string(cfg)
		if strings.Count(got, "proxy_value") != 1 || !strings.Contains(got, tokens["alice"]) {
			t.Fatalf("with site service %q the routes are not alice's alone:\n%s", backend, got)
		}
	}
	must(t, os.Remove(dir.own("alice")))
	cfg, err = dir.Render()
	must(t, err)
	if !strings.HasSuffix(string(cfg), "secrets: []\n") {
		t.Fatalf("no key anywhere must leave no route:\n%s", cfg)
	}
	_ = store
}

func TestRenderRefusesUnsafeTokenFile(t *testing.T) {
	dir, _ := stateDir(t, nil)
	for _, bad := range []string{`{"../x":"ohp_a"}`, `{"alice":"not-a-token"}`, `[1]`} {
		must(t, writeFile(dir.tokens(), []byte(bad)))
		if _, err := dir.Render(); err == nil {
			t.Fatalf("rendered %s", bad)
		}
	}
}

// Every change is on disk and told to iron with the management token, and a
// token is stable per person but never shared between people.
func TestStoreChangesReloadIron(t *testing.T) {
	reloads := 0
	dir, store := stateDir(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/reload" || r.Method != http.MethodPost || r.Header.Get("Authorization") != "Bearer management-secret" {
			http.Error(w, "no", http.StatusUnauthorized)
			return
		}
		reloads++
		w.Write([]byte(`{"status":"ok"}`))
	}))
	ctx := context.Background()
	a, err := store.Token(ctx, "alice")
	must(t, err)
	again, err := store.Token(ctx, "alice")
	must(t, err)
	b, err := store.Token(ctx, "bob")
	must(t, err)
	if a != again || a == b || !IsToken(a) || len(a) < 16 || reloads != 2 {
		t.Fatalf("tokens %q %q %q after %d reloads", a, again, b, reloads)
	}
	must(t, store.SetOwn(ctx, "alice", "ALICE-OWN-KEY-0123456"))
	cfg, err := os.ReadFile(dir.config())
	must(t, err)
	if !strings.Contains(string(cfg), a) || reloads != 3 {
		t.Fatalf("config after saving a key (%d reloads):\n%s", reloads, cfg)
	}
	info, err := os.Stat(dir.own("alice"))
	must(t, err)
	if info.Mode().Perm() != 0600 {
		t.Fatalf("key file mode %v", info.Mode())
	}
	must(t, store.Revoke(ctx, "alice"))
	if _, err = os.Stat(dir.own("alice")); !os.IsNotExist(err) {
		t.Fatal("own key survived revoke")
	}
	tokens, err := dir.readTokens()
	must(t, err)
	if _, ok := tokens["alice"]; ok || tokens["bob"] != b {
		t.Fatalf("tokens after revoking alice: %v", tokens)
	}
	if err = store.SetOwn(ctx, "../root", "x"); err == nil {
		t.Fatal("a path-shaped person name was accepted")
	}
}

func TestStoreReportsIronThatDoesNotAnswer(t *testing.T) {
	_, store := stateDir(t, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { http.Error(w, "bad config", 422) }))
	if err := store.SetOwn(context.Background(), "alice", "ALICE-OWN-KEY-0123456"); err == nil {
		t.Fatal("a refused reload was reported as done")
	}
	if !store.Ready() {
		t.Fatal("an iron that answers on its management port is ready")
	}
	l, _ := net.Listen("tcp", "127.0.0.1:0")
	addr := l.Addr().String()
	l.Close()
	dir, store := stateDir(t, nil)
	b, _ := json.Marshal(listenAddrs{Tunnel: "127.0.0.1:2", Management: addr})
	must(t, writeFile(dir.listen(), b))
	if store.Ready() {
		t.Fatal("a stopped iron is ready")
	}
}

func TestNewTokenShape(t *testing.T) {
	seen := map[string]bool{}
	for i := 0; i < 50; i++ {
		tok, err := NewToken()
		must(t, err)
		if !IsToken(tok) || len(tok) != 36 || strings.Trim(tok, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-") != "" || seen[tok] {
			t.Fatalf("token %q", tok)
		}
		seen[tok] = true
	}
}

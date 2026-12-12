//go:build linux

package ironproxy

import (
	"context"
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

// People are told apart by subject (ADR 0041), never by account name.
const (
	subjAlice = "42"
	subjBob   = "43"
	subjCarol = "local:abcdefghijklmnopqrstuvwxyz"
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
	tokens := map[string]string{subjAlice: TokenPrefix + "aaaa", subjBob: TokenPrefix + "bbbb", subjCarol: TokenPrefix + "cccc"}
	must(t, dir.writeTokens(tokens))
	must(t, writeFile(dir.own(Search, subjAlice), []byte("ALICE-OWN-KEY-0123456")))
	site(t, dir, "brave")
	cfg, err := dir.Render()
	must(t, err)
	got := string(cfg)
	for _, want := range []string{
		`{type: file, path: "` + dir.own(Search, subjAlice) + `"}`,
		`{type: file, path: "` + dir.SitePath() + `", json_key: key}`,
		`proxy_value: "` + tokens[subjAlice] + `"`, `proxy_value: "` + tokens[subjBob] + `"`, `proxy_value: "` + tokens[subjCarol] + `"`,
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
		if strings.Count(got, "proxy_value") != 1 || !strings.Contains(got, tokens[subjAlice]) {
			t.Fatalf("with site service %q the routes are not alice's alone:\n%s", backend, got)
		}
	}
	must(t, os.Remove(dir.own(Search, subjAlice)))
	cfg, err = dir.Render()
	must(t, err)
	if !strings.HasSuffix(string(cfg), "secrets: []\n") {
		t.Fatalf("no key anywhere must leave no route:\n%s", cfg)
	}
	_ = store
}

func TestRenderRefusesUnsafeTokenFile(t *testing.T) {
	dir, _ := stateDir(t, nil)
	for _, bad := range []string{`{"../x":"ohp_a"}`, `{subjAlice:"not-a-token"}`, `[1]`} {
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
	a, err := store.Token(ctx, subjAlice)
	must(t, err)
	again, err := store.Token(ctx, subjAlice)
	must(t, err)
	b, err := store.Token(ctx, subjBob)
	must(t, err)
	if a != again || a == b || !IsToken(a) || len(a) < 16 || reloads != 2 {
		t.Fatalf("tokens %q %q %q after %d reloads", a, again, b, reloads)
	}
	must(t, store.SetOwn(ctx, subjAlice, Search, "ALICE-OWN-KEY-0123456"))
	cfg, err := os.ReadFile(dir.config())
	must(t, err)
	if !strings.Contains(string(cfg), a) || reloads != 3 {
		t.Fatalf("config after saving a key (%d reloads):\n%s", reloads, cfg)
	}
	info, err := os.Stat(dir.own(Search, subjAlice))
	must(t, err)
	if info.Mode().Perm() != 0600 {
		t.Fatalf("key file mode %v", info.Mode())
	}
	must(t, store.Revoke(ctx, subjAlice))
	if _, err = os.Stat(dir.own(Search, subjAlice)); !os.IsNotExist(err) {
		t.Fatal("own key survived revoke")
	}
	tokens, err := dir.readTokens()
	must(t, err)
	if _, ok := tokens[subjAlice]; ok || tokens[subjBob] != b {
		t.Fatalf("tokens after revoking alice: %v", tokens)
	}
	for _, bad := range []string{"../root", "alice", "local:../x", "042"} {
		if err = store.SetOwn(ctx, bad, Search, "x"); err == nil {
			t.Fatalf("%q was accepted as a person", bad)
		}
	}
	// A local person's subject is safe in a file name.
	must(t, store.SetOwn(ctx, subjCarol, Search, "CAROL-OWN-KEY-0123456"))
	if b, err := os.ReadFile(filepath.Join(string(dir), "keys", "own-search-local_abcdefghijklmnopqrstuvwxyz")); err != nil || string(b) != "CAROL-OWN-KEY-0123456" {
		t.Fatalf("local person's key file: %q %v", b, err)
	}
}

func TestStoreReportsIronThatDoesNotAnswer(t *testing.T) {
	_, store := stateDir(t, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { http.Error(w, "bad config", 422) }))
	if err := store.SetOwn(context.Background(), subjAlice, Search, "ALICE-OWN-KEY-0123456"); err == nil {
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

func TestDefiniteCredentialRefusalRestoresPriorIronKey(t *testing.T) {
	dir, store := stateDir(t, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) }))
	ctx := context.Background()
	svc, _ := ModelService("minimax-cn")
	const initial = "synthetic-initial-key"
	must(t, store.SetOwn(ctx, subjAlice, svc, initial))
	err := store.SetOwnChecked(ctx, subjAlice, svc, "synthetic-new-key", func() (bool, error) {
		return false, ErrProviderConflict
	})
	if !errors.Is(err, ErrProviderConflict) {
		t.Fatalf("expected definite refusal: %v", err)
	}
	kept, err := os.ReadFile(dir.own(svc, subjAlice))
	if err != nil || string(kept) != initial {
		t.Fatalf("did not restore the originally connected credential: %v", err)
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

func siteAI(t *testing.T, dir Dir, provider string) {
	t.Helper()
	b, _ := json.Marshal(map[string]any{"version": 1, "provider": provider, "key": "sk-site-0123456789012345678", "set_at": "2026-12-11T00:00:00Z"})
	must(t, writeFile(dir.SiteAIPath(), b))
}

// Each model provider is its own route: the person's token reaches only the
// keys they have, each on its own host and header only; the site AI key serves
// the one provider it is for; removing one key leaves the person's others.
func TestRenderModelRoutesAreScopedPerProvider(t *testing.T) {
	dir, store := stateDir(t, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte(`{}`)) }))
	ctx := context.Background()
	alice, err := store.Token(ctx, subjAlice)
	must(t, err)
	_, err = store.Token(ctx, subjBob)
	must(t, err)
	anthropic, _ := ModelService("anthropic")
	openai, _ := ModelService("openai")
	if _, ok := ModelService("search"); ok {
		t.Fatal("search is not a model provider")
	}
	must(t, store.SetOwn(ctx, subjAlice, anthropic, "sk-ant-ALICE-0123456789012345"))
	must(t, store.SetOwn(ctx, subjAlice, openai, "sk-ALICE-OPENAI-0123456789"))
	siteAI(t, dir, "openai")
	must(t, store.Apply(ctx))
	cfg, err := os.ReadFile(dir.config())
	must(t, err)
	got := string(cfg)
	for _, want := range []string{
		`match_headers: ["X-Api-Key"]`, `host: "api.anthropic.com"`,
		`match_headers: ["Authorization"]`, `host: "api.openai.com"`,
	} {
		if !strings.Contains(got, want) {
			t.Fatalf("config lacks %s:\n%s", want, got)
		}
	}
	// Alice: her anthropic and her own openai key. Bob: the site's openai key
	// only. Nobody has a route to a provider no key is behind.
	if strings.Count(got, "proxy_value") != 3 || strings.Count(got, "json_key: key") != 1 || strings.Contains(got, "deepseek") || strings.Contains(got, "googleapis") || strings.Contains(got, SearchHost) {
		t.Fatalf("routes are not alice's two and bob's site one:\n%s", got)
	}
	if !strings.Contains(got, `{type: file, path: "`+dir.own(openai, subjAlice)+`"}`) || !strings.Contains(got, alice) {
		t.Fatalf("alice's own openai key does not win over the site's:\n%s", got)
	}
	for _, secret := range []string{"ALICE", "sk-site"} {
		if strings.Contains(got, secret) {
			t.Fatal("a key value is in the configuration")
		}
	}
	// A site key for a provider the service list does not know has no route.
	siteAI(t, dir, "unknown")
	cfg, _ = dir.Render()
	if strings.Contains(string(cfg), "json_key") {
		t.Fatalf("a site key of an unknown provider has a route:\n%s", cfg)
	}
	// Removing one own key leaves the other and the token.
	must(t, store.RemoveOwn(ctx, subjAlice, anthropic))
	cfg, _ = os.ReadFile(dir.config())
	if strings.Contains(string(cfg), "anthropic") || !strings.Contains(string(cfg), "api.openai.com") {
		t.Fatalf("removing alice's anthropic key:\n%s", cfg)
	}
	if tokens, _ := dir.readTokens(); tokens[subjAlice] != alice {
		t.Fatal("removing a key removed the token")
	}
	must(t, store.Revoke(ctx, subjAlice))
	if exists(dir.own(openai, subjAlice)) {
		t.Fatal("a revoked person's key survived")
	}
}

func TestRegionalSiteSourceCannotReadNewRouteThroughOldField(t *testing.T) {
	dir, store := stateDir(t, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) }))
	_, err := store.Token(context.Background(), subjAlice)
	must(t, err)
	const key = "sk-site-0123456789012345678"
	write := func(provider string) {
		t.Helper()
		b, _ := json.Marshal(map[string]any{"version": 2, "provider": provider, "key_" + provider: key, "set_at": "2026-12-11T00:00:00Z"})
		must(t, writeFile(dir.SiteAIPath(), b))
	}
	write("moonshotai-cn")
	old, err := dir.Render()
	must(t, err)
	if !strings.Contains(string(old), "json_key: key_moonshotai-cn}") || !strings.Contains(string(old), `host: "api.moonshot.cn"`) {
		t.Fatal("wrong endpoint or field for China key")
	}
	write("moonshotai")
	next, err := dir.Render()
	must(t, err)
	if strings.Contains(string(next), "key_moonshotai-cn") || !strings.Contains(string(next), "json_key: key_moonshotai}") || !strings.Contains(string(next), `host: "api.moonshot.ai"`) || strings.Contains(string(next), key) {
		t.Fatal("wrong endpoint or field for global key")
	}
}

func TestRegistryDoesNotAliasDifferentKeys(t *testing.T) {
	seen := map[string]string{}
	for _, svc := range Services {
		slot := svc.Host + ":" + strings.ToLower(svc.Header)
		if peer := seen[slot]; peer != "" {
			route, _ := providerregistry.Get(svc.Name)
			other, _ := providerregistry.Get(peer)
			if route.ExclusiveGroup == "" || route.ExclusiveGroup != other.ExclusiveGroup || route.ExclusiveReason == "" || other.ExclusiveReason == "" {
				t.Fatalf("%s and %s share a key slot without exclusion", svc.Name, peer)
			}
		}
		seen[slot] = svc.Name
	}
}

func TestOneQwenPlanPerPersonAndRegion(t *testing.T) {
	_, store := stateDir(t, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) }))
	ctx := context.Background()
	personal, _ := ModelService("qwen-token-plan-individual")
	team, _ := ModelService("qwen-token-plan")
	beijing, _ := ModelService("qwen-token-plan-cn")
	must(t, store.SetOwn(ctx, subjAlice, personal, "synthetic-personal"))
	if err := store.SetOwn(ctx, subjAlice, team, "synthetic-team"); !errors.Is(err, ErrProviderConflict) {
		t.Fatalf("second plan: %v", err)
	}
	must(t, store.SetOwn(ctx, subjAlice, beijing, "synthetic-beijing"))
	must(t, store.SetOwn(ctx, subjBob, team, "synthetic-bob-team"))
	must(t, store.RemoveOwn(ctx, subjAlice, personal))
	must(t, store.SetOwn(ctx, subjAlice, team, "synthetic-team"))
}

// A token that could not reach iron is not kept for a retry to hand out.
func TestTokenIsNotKeptWhenIronRefusedIt(t *testing.T) {
	refuse := true
	dir, store := stateDir(t, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		if refuse {
			http.Error(w, "no", 500)
			return
		}
		w.Write([]byte(`{}`))
	}))
	ctx := context.Background()
	if _, err := store.Token(ctx, subjAlice); err == nil {
		t.Fatal("a token iron refused was handed out")
	}
	if tokens, _ := dir.readTokens(); len(tokens) != 0 {
		t.Fatalf("the refused token was kept: %v", tokens)
	}
	refuse = false
	token, err := store.Token(ctx, subjAlice)
	must(t, err)
	if tokens, _ := dir.readTokens(); !IsToken(token) || tokens[subjAlice] != token {
		t.Fatal("the retry made no token")
	}
}

//go:build linux

package daemon

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

var testSalt = strings.Repeat("5a", 32)

func testFingerprint(key string) string {
	m := hmac.New(sha256.New, mustHex(testSalt))
	m.Write([]byte(key))
	return hex.EncodeToString(m.Sum(nil))
}

func mustHex(s string) []byte { b, _ := hex.DecodeString(s); return b }

func storedKey(t *testing.T, home, provider string) string {
	t.Helper()
	raw, _ := os.ReadFile(filepath.Join(home, ".pi/agent/auth.json"))
	var stored map[string]struct{ Type, Key string }
	_ = json.Unmarshal(raw, &stored)
	return stored[provider].Key
}

// An already-joined person gets the site key only where their Pi has none
// for the provider or exactly a copy the site gave earlier; their own key
// or subscription is never touched, and the check writes nothing.
func TestGiveSiteKeyReplacesOnlySiteCopies(t *testing.T) {
	p, home := piFixture(t)
	ctx := context.Background()
	old := "sk-ant-api03-" + strings.Repeat("O", 40) + "m4Pz"
	cur := "sk-ant-api03-" + strings.Repeat("C", 40) + "7Q2x"
	check := func(earlier ...string) string {
		t.Helper()
		got, err := p.CheckSiteKey(ctx, "anthropic", SiteKeyInput{Salt: testSalt, Current: testFingerprint(cur), Earlier: append([]string{}, earlier...)})
		if err != nil {
			t.Fatal(err)
		}
		return got
	}
	give := func(key string, earlier ...string) string {
		t.Helper()
		got, err := p.GiveSiteKey(ctx, "anthropic", SiteKeyInput{Salt: testSalt, Key: key, Earlier: append([]string{}, earlier...)})
		if err != nil {
			t.Fatal(err)
		}
		return got
	}
	if got := check(); got != "absent" {
		t.Fatal(got)
	}
	if _, err := os.Stat(filepath.Join(home, ".pi/agent/auth.json")); err == nil {
		if storedKey(t, home, "anthropic") != "" {
			t.Fatal("a check wrote a key")
		}
	}
	if got := give(old); got != "seeded" {
		t.Fatal(got)
	}
	models, err := p.catalog(ctx, "")
	if err != nil || models.DefaultProvider == nil || *models.DefaultProvider != "anthropic" {
		t.Fatal("the first site key did not become the default of a person with none")
	}
	settings := filepath.Join(home, ".pi/agent/settings.json")
	before, _ := os.ReadFile(settings)
	if got := check(testFingerprint(old)); got != "earlier" {
		t.Fatal(got)
	}
	// Without the earlier fingerprint the old copy is not recognised, and
	// anything unrecognised is the person's own.
	if got := check(); got != "own" {
		t.Fatal(got)
	}
	if got := give(cur); got != "kept" || storedKey(t, home, "anthropic") != old {
		t.Fatal("replaced an unrecognised key", got)
	}
	if got := give(cur, testFingerprint(old)); got != "replaced" || storedKey(t, home, "anthropic") != cur {
		t.Fatal("did not replace the site's earlier copy", got)
	}
	if after, _ := os.ReadFile(settings); !bytes.Equal(before, after) {
		t.Fatal("a replacement changed the person's settings")
	}
	if got := check(testFingerprint(old)); got != "current" {
		t.Fatal(got)
	}
	if got := give(cur, testFingerprint(old)); got != "already_current" {
		t.Fatal(got)
	}
	// The person changes to their own key; nothing the site sends replaces it.
	own := "sk-ant-api03-" + strings.Repeat("M", 40) + "k9Lw"
	if _, err := p.credentials(ctx, "save", "anthropic", own); err != nil {
		t.Fatal(err)
	}
	if got := check(testFingerprint(old)); got != "own" {
		t.Fatal(got)
	}
	if got := give(cur, testFingerprint(old)); got != "kept" || storedKey(t, home, "anthropic") != own {
		t.Fatal("overwrote the person's own key", got)
	}

	// A Claude sign-in kept under the same id, and a raw command reference,
	// are the person's own and stay byte for byte.
	for _, entry := range []string{
		`{"anthropic":{"type":"oauth","access":"synthetic-access","refresh":"synthetic-refresh","expires":4102444800000}}`,
		`{"anthropic":{"type":"api_key","key":"!echo sk-ant-api03-` + strings.Repeat("O", 40) + `m4Pz"}}`,
	} {
		p2, home2 := piFixture(t)
		path := filepath.Join(home2, ".pi/agent/auth.json")
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(entry), 0600); err != nil {
			t.Fatal(err)
		}
		in := SiteKeyInput{Salt: testSalt, Current: testFingerprint(cur), Earlier: []string{testFingerprint(old)}}
		if got, err := p2.CheckSiteKey(ctx, "anthropic", in); err != nil || got != "own" {
			t.Fatal(got, err)
		}
		if got, err := p2.GiveSiteKey(ctx, "anthropic", SiteKeyInput{Salt: testSalt, Key: cur, Earlier: in.Earlier}); err != nil || got != "kept" {
			t.Fatal(got, err)
		}
		if raw, _ := os.ReadFile(path); string(raw) != entry {
			t.Fatal("the site key changed a credential the person added")
		}
	}

	// Malformed input never reaches Pi.
	for _, in := range []SiteKeyInput{
		{Salt: "zz", Key: cur, Earlier: []string{}},
		{Salt: testSalt, Key: "!id", Earlier: []string{}},
		{Salt: testSalt, Key: cur},
		{Salt: testSalt, Key: cur, Current: testFingerprint(cur), Earlier: []string{}},
		{Salt: testSalt, Key: cur, Earlier: []string{"nothex"}},
	} {
		if _, err := p.GiveSiteKey(ctx, "anthropic", in); err == nil {
			t.Fatalf("accepted %+v", in)
		}
	}
	if _, err := p.CheckSiteKey(ctx, "anthropic", SiteKeyInput{Salt: testSalt, Current: testFingerprint(cur), Earlier: []string{testFingerprint(cur)}}); err == nil {
		t.Fatal("accepted the current fingerprint as an earlier one")
	}
}

// The write decides under Pi's own file lock: a key the person saves while
// the site's write waits is never replaced, even though a check made before
// the lock said earlier.
func TestGiveSiteKeyDecidesUnderTheLock(t *testing.T) {
	p, home := piFixture(t)
	path := filepath.Join(home, ".pi/agent/auth.json")
	old := "sk-" + strings.Repeat("o", 30) + "olds"
	cur := "sk-" + strings.Repeat("n", 30) + "news"
	own := "sk-" + strings.Repeat("p", 30) + "mine"
	if got, err := p.GiveSiteKey(context.Background(), "openai", SiteKeyInput{Salt: testSalt, Key: old, Earlier: []string{}}); err != nil || got != "seeded" {
		t.Fatal(got, err)
	}
	storage, _ := filepath.Abs(filepath.Join("pi-device-test", "node_modules", "@earendil-works", "pi-coding-agent", "dist", "core", "auth-storage.js"))
	holder := `import { AuthStorage } from ` + strconvQuote(storage) + `;
import { createInterface } from 'node:readline';
const lines = createInterface({ input: process.stdin });
await AuthStorage.create(process.argv[1]).storage.withLockAsync(async () => {
  process.stdout.write('locked\n');
  for await (const _ of lines) break;
  return { result: undefined, next: JSON.stringify({ openai: { type: 'api_key', key: process.argv[2] } }) };
});
`
	node, _ := exec.LookPath("node")
	cmd := exec.Command(node, "--input-type=module", "--eval", holder, path, own)
	cmd.Env = []string{"PATH=/usr/bin:/bin", "HOME=" + home}
	in, _ := cmd.StdinPipe()
	out, _ := cmd.StdoutPipe()
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer cmd.Process.Kill()
	buf := make([]byte, 7)
	if _, err := io.ReadFull(out, buf); err != nil || string(buf) != "locked\n" {
		t.Fatal("holder did not take the lock", err, string(buf))
	}
	result := make(chan string, 1)
	go func() {
		got, _ := p.GiveSiteKey(context.Background(), "openai", SiteKeyInput{Salt: testSalt, Key: cur, Earlier: []string{testFingerprint(old)}})
		result <- got
	}()
	select {
	case got := <-result:
		t.Fatal("the write did not wait for the lock", got)
	case <-time.After(1500 * time.Millisecond):
	}
	_, _ = io.WriteString(in, "save\n")
	_ = in.Close()
	select {
	case got := <-result:
		if got != "kept" {
			t.Fatal("write answered", got)
		}
	case <-time.After(15 * time.Second):
		t.Fatal("write never finished")
	}
	_ = cmd.Wait()
	if storedKey(t, home, "openai") != own {
		t.Fatal("the person's own key was replaced")
	}
}

// The route answers only the gateway peer, with one fixed word, and refuses
// any request shape it does not know before Pi runs.
func TestSiteKeyHandler(t *testing.T) {
	p, _ := piFixture(t)
	cur := "sk-" + strings.Repeat("n", 30) + "news"
	trusted := true
	h := SiteKeyHandler(transport.Config{}, func(*http.Request) bool { return trusted }, p)
	post := func(body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(http.MethodPost, SiteKeyPath, strings.NewReader(body))
		r.Host = "unix"
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	check := `{"schema_version":1,"action":"check","provider":"openai","salt":"` + testSalt + `","current":"` + testFingerprint(cur) + `","earlier":[]}`
	if w := post(check); w.Code != 200 || strings.TrimSpace(w.Body.String()) != `{"schema_version":1,"state":"absent"}` {
		t.Fatal(w.Code, w.Body.String())
	}
	seed := `{"schema_version":1,"action":"seed","provider":"openai","salt":"` + testSalt + `","key":"` + cur + `","earlier":[]}`
	if w := post(seed); w.Code != 200 || strings.TrimSpace(w.Body.String()) != `{"outcome":"seeded","schema_version":1}` {
		t.Fatal(w.Code, w.Body.String())
	}
	for _, bad := range []string{
		strings.Replace(check, `"check"`, `"save"`, 1),
		strings.Replace(check, `"openai"`, `"openai-codex"`, 1),
		// A key-backed subscription is still not eligible for a site key.
		`{"schema_version":1,"action":"seed","provider":"zai","salt":"` + testSalt + `","key":"` + testProxyToken + `","earlier":[]}`,
		strings.Replace(check, `"earlier":[]`, `"earlier":[],"subject":"1"`, 1),
		strings.Replace(seed, `"earlier":[]`, `"earlier":[],"current":"`+testFingerprint(cur)+`"`, 1),
		`{"schema_version":2}`,
	} {
		if w := post(bad); w.Code != 400 {
			t.Fatal("accepted", bad, w.Code)
		}
	}
	trusted = false
	if w := post(check); w.Code != 403 {
		t.Fatal("answered a peer other than the gateway", w.Code)
	}
}

const testProxyToken = "ohp_0123456789abcdefghijklmnopqrstuv"

func storedEntry(t *testing.T, home, provider string) map[string]any {
	t.Helper()
	raw, _ := os.ReadFile(filepath.Join(home, ".pi/agent/auth.json"))
	var stored map[string]map[string]any
	_ = json.Unmarshal(raw, &stored)
	return stored[provider]
}

// Behind the installation's key proxy (ADR 0044) Pi's key is the person's proxy
// token, which the gateway files the real key for: saving it keeps the real
// key's last four characters for Settings, exporting gives the literal key
// only, and moving a key that is already there replaces exactly that key.
func TestProxyTokenIsPiKeyWithSuffixAndMovesAKey(t *testing.T) {
	p, home := piFixture(t)
	ctx := context.Background()
	key := "sk-ant-api03-" + strings.Repeat("K", 40) + "w3Rt"
	if _, err := p.SaveProxyToken(ctx, "anthropic", "ohp_short", "w3Rt", ""); err == nil {
		t.Fatal("accepted a malformed token")
	}
	if _, err := p.SaveProxyToken(ctx, "anthropic", testProxyToken, "w3Rt", "!command"); err == nil {
		t.Fatal("accepted a command as the key being replaced")
	}
	if got, err := p.ExportKey(ctx, "anthropic"); err != nil || got != "" {
		t.Fatal("export of nothing", got, err)
	}
	// A key the person saved before: exported once, then replaced by the token
	// only while it is still that key.
	if _, err := p.credentials(ctx, "save", "anthropic", key); err != nil {
		t.Fatal(err)
	}
	if got, err := p.ExportKey(ctx, "anthropic"); err != nil || got != key {
		t.Fatal("export", got, err)
	}
	if got, err := p.SaveProxyToken(ctx, "anthropic", testProxyToken, "w3Rt", "sk-ant-api03-"+strings.Repeat("Z", 40)+"zzzz"); err != nil || got != "changed" || storedKey(t, home, "anthropic") != key {
		t.Fatal("replaced a key that was not the one filed", got, err)
	}
	if got, err := p.SaveProxyToken(ctx, "anthropic", testProxyToken, "w3Rt", key); err != nil || got != "saved" {
		t.Fatal("move", got, err)
	}
	entry := storedEntry(t, home, "anthropic")
	if entry["key"] != testProxyToken || entry["suffix"] != "w3Rt" || entry["source"] != "own" || entry["type"] != "api_key" {
		t.Fatalf("Pi holds %v", entry)
	}
	if raw, _ := os.ReadFile(filepath.Join(home, ".pi/agent/auth.json")); bytes.Contains(raw, []byte(key)) {
		t.Fatal("the home still holds the key")
	}
	if got, err := p.ExportKey(ctx, "anthropic"); err != nil || got != "" {
		t.Fatal("a token is not a key to export", got, err)
	}
	state, err := p.credentials(ctx, "read", "", "")
	if err != nil || !state.Anthropic.Present || state.Anthropic.Suffix == nil || *state.Anthropic.Suffix != "w3Rt" {
		t.Fatalf("Settings sees %+v %v", state.Anthropic, err)
	}
	// A subscription kept under the same id is never replaced by a token.
	other, otherHome := piFixture(t)
	authPath := filepath.Join(otherHome, ".pi/agent/auth.json")
	subscription := []byte(`{"anthropic":{"type":"oauth","access":"synthetic-access","refresh":"synthetic-refresh","expires":4102444800000}}`)
	if err := os.MkdirAll(filepath.Dir(authPath), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(authPath, subscription, 0600); err != nil {
		t.Fatal(err)
	}
	if got, err := other.SaveProxyToken(ctx, "anthropic", testProxyToken, "w3Rt", ""); err != nil || got != "conflict" {
		t.Fatal("expected a subscription conflict", got, err)
	}
	if raw, err := os.ReadFile(authPath); err != nil || !bytes.Equal(raw, subscription) {
		t.Fatal("the subscription file changed after conflict", err)
	}
}

// The site key is given as the person's token: the first seed writes it where
// Pi has nothing, a real copy of the site key (named an earlier key) is
// replaced by it, and the person's own key is kept.
func TestSiteKeyIsGivenAsProxyToken(t *testing.T) {
	p, home := piFixture(t)
	ctx := context.Background()
	siteKey := "sk-ant-api03-" + strings.Repeat("S", 40) + "u8Vb"
	if got := p.SeedSiteKey(ctx, "anthropic", testProxyToken); got != "seeded" {
		t.Fatal(got)
	}
	if entry := storedEntry(t, home, "anthropic"); entry["key"] != testProxyToken || entry["source"] != "site" {
		t.Fatalf("Pi holds %v", entry)
	}
	if got := p.SeedSiteKey(ctx, "anthropic", testProxyToken); got != "already_present" {
		t.Fatal(got)
	}
	// A person who joined before iron holds the real site key.
	if _, err := p.credentials(ctx, "save", "anthropic", siteKey); err != nil {
		t.Fatal(err)
	}
	earlier := []string{testFingerprint(siteKey)}
	if got, err := p.CheckSiteKey(ctx, "anthropic", SiteKeyInput{Salt: testSalt, Current: testFingerprint(testProxyToken), Earlier: earlier}); err != nil || got != "earlier" {
		t.Fatal("check", got, err)
	}
	if got, err := p.GiveSiteKey(ctx, "anthropic", SiteKeyInput{Salt: testSalt, Key: testProxyToken, Earlier: earlier}); err != nil || got != "replaced" {
		t.Fatal("give", got, err)
	}
	if entry := storedEntry(t, home, "anthropic"); entry["key"] != testProxyToken || entry["source"] != "site" {
		t.Fatalf("Pi holds %v", entry)
	}
	if got, err := p.GiveSiteKey(ctx, "anthropic", SiteKeyInput{Salt: testSalt, Key: testProxyToken, Earlier: earlier}); err != nil || got != "already_current" {
		t.Fatal("repeat", got, err)
	}
	own := "sk-ant-api03-" + strings.Repeat("M", 40) + "k9Lw"
	if _, err := p.credentials(ctx, "save", "anthropic", own); err != nil {
		t.Fatal(err)
	}
	if got, err := p.GiveSiteKey(ctx, "anthropic", SiteKeyInput{Salt: testSalt, Key: testProxyToken, Earlier: earlier}); err != nil || got != "kept" || storedKey(t, home, "anthropic") != own {
		t.Fatal("a person's own key was replaced", got, err)
	}
}

// Google keys take the token route as the others do: Settings saves one and
// migration exports one, through the same helper.
func TestProxyTokenForGoogleKeys(t *testing.T) {
	p, home := piFixture(t)
	ctx := context.Background()
	key := "AIza" + strings.Repeat("g", 35)
	if got, err := p.ExportKey(ctx, "google"); err != nil || got != "" {
		t.Fatal("export of nothing", got, err)
	}
	if _, err := p.credentials(ctx, "save", "google", key); err != nil {
		t.Fatal(err)
	}
	if got, err := p.ExportKey(ctx, "google"); err != nil || got != key {
		t.Fatal("export", got, err)
	}
	if got, err := p.SaveProxyToken(ctx, "google", testProxyToken, "gggg", key); err != nil || got != "saved" {
		t.Fatal("move", got, err)
	}
	if entry := storedEntry(t, home, "google"); entry["key"] != testProxyToken || entry["suffix"] != "gggg" {
		t.Fatalf("Pi holds %v", entry)
	}
	authPath := filepath.Join(home, ".pi/agent/auth.json")
	before, err := os.ReadFile(authPath)
	if err != nil {
		t.Fatal(err)
	}
	assertUnchanged := func(action string) {
		t.Helper()
		if after, err := os.ReadFile(authPath); err != nil || !bytes.Equal(before, after) {
			t.Fatalf("%s changed the Google credential file: %v", action, err)
		}
	}

	// For an eligible provider, the generic seed must not replace an
	// existing entry, even with a different token.
	otherToken := "ohp_" + strings.Repeat("z", 32)
	if got := p.SeedSiteKey(ctx, "google", otherToken); got != "already_present" {
		t.Fatal("expected the generic seed to keep the existing credential", got)
	}
	assertUnchanged("generic seed")

	// The site-key route accepts Google. Behind the proxy the gateway sends
	// the person's existing token, which must keep its own-key metadata.
	siteKey := "AIza" + strings.Repeat("s", 35)
	body := `{"schema_version":1,"action":"seed","provider":"google","salt":"` + testSalt + `","key":"` + testProxyToken + `","earlier":["` + testFingerprint(siteKey) + `"]}`
	r := httptest.NewRequest(http.MethodPost, SiteKeyPath, strings.NewReader(body))
	r.Host = "unix"
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	SiteKeyHandler(transport.Config{}, func(*http.Request) bool { return true }, p).ServeHTTP(w, r)
	if w.Code != http.StatusOK || strings.TrimSpace(w.Body.String()) != `{"outcome":"already_current","schema_version":1}` {
		t.Fatal("expected the site-key route to accept the current Google token", w.Code, w.Body.String())
	}
	assertUnchanged("site-key route")
}

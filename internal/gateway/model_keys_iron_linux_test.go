//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

// keyDaemon is a person's daemon for the provider key routes: Pi's
// credentials as a map of provider to entry, the gateway's own key requests
// (export and save of a token, as the daemon's helper decides them) and the
// browser's routes. It remembers every body it saw.
type keyDaemon struct {
	mu     sync.Mutex
	pi     map[string]map[string]string
	bodies []string
}

func (d *keyDaemon) serve(t *testing.T, path string) {
	ln, err := net.Listen("unix", path)
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		d.mu.Lock()
		defer d.mu.Unlock()
		d.bodies = append(d.bodies, string(b))
		var body map[string]string
		_ = json.Unmarshal(b, &body)
		w.Header().Set("Content-Type", "application/json")
		reply := func(v any) { json.NewEncoder(w).Encode(v) }
		switch {
		case r.URL.Path == modelKeyDaemonPath && body["action"] == "export_all":
			keys := map[string]string{}
			for provider, entry := range d.pi {
				if key := entry["key"]; validModelKey(provider, key) {
					keys[provider] = key
				}
			}
			reply(map[string]any{"schema_version": 1, "keys": keys})
		case r.URL.Path == modelKeyDaemonPath && body["action"] == "save":
			current := d.pi[body["provider"]]
			for _, peer := range providerregistry.ExclusivePeer(body["provider"]) {
				if d.pi[peer] != nil {
					reply(map[string]any{"schema_version": 1, "outcome": "conflict"})
					return
				}
			}
			if expect := body["expect"]; expect != "" && current["key"] != expect {
				reply(map[string]any{"schema_version": 1, "outcome": "changed"})
				return
			}
			d.pi[body["provider"]] = map[string]string{"key": body["token"], "suffix": body["suffix"], "source": "own"}
			reply(map[string]any{"schema_version": 1, "outcome": "saved"})
		case r.URL.Path == "/api/v1/pi/credentials" && r.Method == http.MethodPost:
			d.pi[body["provider"]] = map[string]string{"key": body["key"]}
			reply(map[string]any{"schema_version": 1})
		case r.URL.Path == "/api/v1/pi/credentials" && r.Method == http.MethodGet:
			reply(map[string]any{"schema_version": 1})
		case strings.HasPrefix(r.URL.Path, "/api/v1/pi/credentials/") && r.Method == http.MethodDelete:
			delete(d.pi, strings.TrimPrefix(r.URL.Path, "/api/v1/pi/credentials/"))
			reply(map[string]any{"schema_version": 1})
		default:
			w.WriteHeader(404)
		}
	})}
	go srv.Serve(ln)
	t.Cleanup(func() { srv.Close() })
}

func (d *keyDaemon) entry(provider string) map[string]string {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.pi[provider]
}

func (d *keyDaemon) saw(substr string) bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	for _, b := range d.bodies {
		if strings.Contains(b, substr) {
			return true
		}
	}
	return false
}

func credentialRequest(h http.Handler, c *http.Cookie, csrf, method, path, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "https://host.test"+path, strings.NewReader(body))
	r.AddCookie(c)
	r.Header.Set("Origin", "https://host.test")
	r.Header.Set("X-Agent-Host-CSRF", csrf)
	if body != "" {
		r.Header.Set("Content-Type", "application/json")
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

const (
	aliceAnthropic = "sk-ant-alice-00000000000000000000Ab12"
	aliceOpenAI    = "sk-alice-openai-0000000000000000Cd34"
	aliceDeepSeek  = "sk-alice-deepseek-00000000000000Ef56"
)

func keyDaemonFor(t *testing.T, x *accessHarness) *keyDaemon {
	t.Helper()
	dir, err := os.MkdirTemp("", "mk")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(dir) })
	d := &keyDaemon{pi: map[string]map[string]string{}}
	d.serve(t, filepath.Join(dir, "alice"))
	x.broker.routes["42"] = BrokerRoute{UID: uint32(os.Getuid()), Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"}
	x.auth.snapshotDial = func(ctx context.Context, path string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "unix", filepath.Join(dir, "alice"))
	}
	return d
}

// With iron running a person's own provider key is filed where only iron reads
// it and their Pi holds their token instead; the keys Pi still held as they
// were move with it; removing a key removes iron's side of it. The person's
// daemon is sent a key only to be asked for it back (export) and never a
// token's key in a save, and nothing is logged.
func TestModelKeyGoesBehindIron(t *testing.T) {
	x := newAccessHarness(t)
	var logs bytes.Buffer
	x.auth.log = CallbackLogger(&logs)
	ironDir := filepath.Join(x.dir, "iron")
	iron := newFakeIron(t, ironDir)
	alice := keyDaemonFor(t, x)
	alice.pi["openai"] = map[string]string{"key": aliceOpenAI}
	alice.pi["google"] = map[string]string{"type": "oauth-like", "key": "not a literal key"}
	c := x.login("42", "alice")
	csrf := x.csrf(c)

	for _, body := range []string{
		`{"provider":"anthropic","key":"short"}`,
		`{"provider":"search","key":"` + aliceAnthropic + `"}`,
		`{"provider":"anthropic","key":"` + aliceAnthropic + `","extra":1}`,
		`{"provider":"google","key":"` + aliceAnthropic + `"}`,
	} {
		if w := credentialRequest(x.h, c, csrf, "POST", "/api/v1/pi/credentials", body); w.Code != 400 {
			t.Fatal("accepted", body, w.Code)
		}
	}
	if _, err := os.Stat(filepath.Join(ironDir, "tokens.json")); !os.IsNotExist(err) {
		t.Fatal("a refused key left a token")
	}

	w := credentialRequest(x.h, c, csrf, "POST", "/api/v1/pi/credentials", `{"provider":"anthropic","key":"`+aliceAnthropic+`"}`)
	if w.Code != 200 {
		t.Fatal("save", w.Code, w.Body.String())
	}
	held := alice.entry("anthropic")
	token := held["key"]
	if !ironproxy.IsToken(token) || held["suffix"] != "Ab12" {
		t.Fatalf("the person's Pi holds %v", held)
	}
	if got := alice.entry("openai"); got["key"] != token || got["suffix"] != "Cd34" {
		t.Fatalf("the OpenAI key that was in Pi was not moved: %v", got)
	}
	if got := alice.entry("google"); got["key"] != "not a literal key" {
		t.Fatalf("a credential that is no literal key was touched: %v", got)
	}
	for provider, want := range map[string]string{"anthropic": aliceAnthropic, "openai": aliceOpenAI} {
		b, err := os.ReadFile(filepath.Join(ironDir, "keys", "own-"+provider+"-42"))
		if err != nil || string(b) != want {
			t.Fatal("iron's key file for", provider, string(b), err)
		}
	}
	cfg := iron.last()
	if !strings.Contains(cfg, token) || !strings.Contains(cfg, "api.anthropic.com") || !strings.Contains(cfg, "api.openai.com") || strings.Contains(cfg, aliceAnthropic) || strings.Contains(cfg, aliceOpenAI) {
		t.Fatal("iron was not told about the routes, or its configuration holds a key:\n" + cfg)
	}
	// The anthropic key never went to the daemon; the openai key went once, in
	// the export's request-free answer and the swap's expect.
	if alice.saw(aliceAnthropic) {
		t.Fatal("the new key reached the person's daemon")
	}
	if strings.Contains(logs.String(), aliceAnthropic[:20]) || strings.Contains(logs.String(), aliceOpenAI[:20]) {
		t.Fatal("a key reached the log")
	}

	if w := credentialRequest(x.h, c, csrf, "DELETE", "/api/v1/pi/credentials/anthropic", ""); w.Code != 200 || alice.entry("anthropic") != nil {
		t.Fatal("delete", w.Code, w.Body.String())
	}
	if _, err := os.Stat(filepath.Join(ironDir, "keys", "own-anthropic-42")); !os.IsNotExist(err) {
		t.Fatal("iron kept the key after the person removed it")
	}
	if cfg := iron.last(); strings.Contains(cfg, "api.anthropic.com") || !strings.Contains(cfg, "api.openai.com") {
		t.Fatal("removing the Anthropic key changed the wrong routes:\n" + cfg)
	}
}

func TestEveryRegisteredKeyRouteFilesAndRemovesBehindIron(t *testing.T) {
	x := newAccessHarness(t)
	dir := filepath.Join(x.dir, "iron")
	iron := newFakeIron(t, dir)
	alice := keyDaemonFor(t, x)
	c := x.login("42", "alice")
	csrf := x.csrf(c)
	literal := map[string]string{
		"sk":        "sk-synthetic-12345678901234",
		"google":    "AQ.synthetic-12345678901234",
		"kimi-code": "sk-kimi-synthetic-12345",
		"glm":       "synthetic-id.tail",
		"minimax":   "sk-cp-synthetic-12345",
		"qwen":      "sk-sp-synthetic-12345",
		"xai":       "xai-synthetic-12345",
	}
	for _, id := range providerregistry.KeyIDs() {
		t.Run(id, func(t *testing.T) {
			route, _ := providerregistry.Get(id)
			key := literal[route.KeyShape]
			call := func(provider, key string) *httptest.ResponseRecorder {
				body, _ := json.Marshal(map[string]string{"provider": provider, "key": key})
				return credentialRequest(x.h, c, csrf, "POST", piCredentialsPath, string(body))
			}
			if out := call(id, key); out.Code != 200 {
				t.Fatalf("save: %d %s", out.Code, out.Body)
			}
			entry := alice.entry(id)
			if !ironproxy.IsToken(entry["key"]) || entry["suffix"] != key[len(key)-4:] || alice.saw(key) {
				t.Fatal("the daemon did not keep only the token and suffix")
			}
			if id == "qwen-token-plan-individual" {
				conflict := call("qwen-token-plan", "sk-sp-synthetic-OTHER123456")
				if conflict.Code != 409 || !strings.Contains(conflict.Body.String(), "provider_conflict") {
					t.Fatalf("second plan not refused: %d %s", conflict.Code, conflict.Body)
				}
			}
			file := filepath.Join(dir, "keys", "own-"+id+"-42")
			value, err := os.ReadFile(file)
			host, header, _ := providerregistry.KeyBinding(id)
			if err != nil || string(value) != key || !strings.Contains(iron.last(), host) || !strings.Contains(iron.last(), header) {
				t.Fatalf("iron did not file and route the key: %v", err)
			}
			if out := credentialRequest(x.h, c, csrf, "DELETE", piCredentialsPath+"/"+id, ""); out.Code != 200 || alice.entry(id) != nil {
				t.Fatalf("delete: %d %s", out.Code, out.Body)
			}
			if _, err := os.Stat(file); !os.IsNotExist(err) || strings.Contains(iron.last(), host) {
				t.Fatal("iron retained the key or route")
			}
		})
	}
}

// A literal plan can predate iron. A failed switch must not leave the plan
// that never connected occupying the region's slot in iron.
func TestQwenPlanConflictDoesNotLeaveAnIronBinding(t *testing.T) {
	x := newAccessHarness(t)
	dir := filepath.Join(x.dir, "iron")
	newFakeIron(t, dir)
	alice := keyDaemonFor(t, x)
	const personal, team = "qwen-token-plan-individual", "qwen-token-plan"
	const key = "sk-sp-synthetic-1234567"
	alice.pi[team] = map[string]string{"key": key}
	c := x.login("42", "alice")
	csrf := x.csrf(c)
	post := func(id string) *httptest.ResponseRecorder {
		payload, _ := json.Marshal(map[string]string{"provider": id, "key": key})
		return credentialRequest(x.h, c, csrf, "POST", piCredentialsPath, string(payload))
	}
	if out := post(personal); out.Code != 409 {
		t.Fatalf("save with native plan conflict: %d %s", out.Code, out.Body)
	}
	if _, err := os.Stat(filepath.Join(dir, "keys", "own-"+personal+"-42")); !os.IsNotExist(err) || alice.entry(personal) != nil {
		t.Fatal("the unconnected plan kept a binding")
	}
	if out := post(team); out.Code != 200 || !ironproxy.IsToken(alice.entry(team)["key"]) {
		t.Fatalf("connect previously configured plan: %d %s", out.Code, out.Body)
	}
}

// Where iron has run but does not answer, a key is not saved at all, and the
// key goes nowhere: neither to iron's files nor to the person's daemon.
func TestModelKeyIsNotSavedWhileIronIsDown(t *testing.T) {
	x := newAccessHarness(t)
	ironDir := filepath.Join(x.dir, "iron")
	iron := newFakeIron(t, ironDir)
	iron.srv.Close()
	alice := keyDaemonFor(t, x)
	c := x.login("42", "alice")
	w := credentialRequest(x.h, c, x.csrf(c), "POST", "/api/v1/pi/credentials", `{"provider":"anthropic","key":"`+aliceAnthropic+`"}`)
	if w.Code != 503 {
		t.Fatal("save while iron is down", w.Code, w.Body.String())
	}
	if alice.saw(aliceAnthropic) || alice.entry("anthropic") != nil {
		t.Fatal("the key reached the person's daemon")
	}
	if _, err := os.Stat(filepath.Join(ironDir, "keys", "own-anthropic-42")); !os.IsNotExist(err) {
		t.Fatal("the key was filed with an iron that is not running")
	}
}

// Without any iron on the installation a key is saved as it always was.
func TestModelKeyWithoutIronIsSavedByTheDaemon(t *testing.T) {
	x := newAccessHarness(t)
	alice := keyDaemonFor(t, x)
	c := x.login("42", "alice")
	if w := credentialRequest(x.h, c, x.csrf(c), "POST", "/api/v1/pi/credentials", `{"provider":"anthropic","key":"`+aliceAnthropic+`"}`); w.Code != 200 {
		t.Fatal("save", w.Code, w.Body.String())
	}
	if alice.entry("anthropic")["key"] != aliceAnthropic {
		t.Fatalf("the daemon holds %v", alice.entry("anthropic"))
	}
	if _, err := os.Stat(filepath.Join(x.dir, "iron")); !os.IsNotExist(err) {
		t.Fatal("a host without iron got an iron directory")
	}
}

// The explicit move does what a save does for the keys already in a person's
// Pi, and leaves a key the person changed meanwhile alone.
func TestMoveKeysControlMovesLiteralKeysOnly(t *testing.T) {
	x := newAccessHarness(t)
	ironDir := filepath.Join(x.dir, "iron")
	newFakeIron(t, ironDir)
	alice := keyDaemonFor(t, x)
	alice.pi["deepseek"] = map[string]string{"key": aliceDeepSeek}
	alice.pi["anthropic"] = map[string]string{"key": "!command"}
	x.login("42", "alice")
	// A dry run names what it would move and moves nothing.
	if out, err := x.auth.moveKeysControl(context.Background(), "42", true); err != nil || !strings.Contains(string(out), `"moved":["deepseek"]`) || !strings.Contains(string(out), `"checked"`) || alice.entry("deepseek")["key"] != aliceDeepSeek {
		t.Fatal("dry run", string(out), err)
	}
	if _, err := os.Stat(filepath.Join(ironDir, "keys", "own-deepseek-42")); !os.IsNotExist(err) {
		t.Fatal("a dry run filed a key")
	}
	alice.mu.Lock()
	reads := len(alice.bodies)
	alice.mu.Unlock()
	if reads != 1 || !alice.saw(`"action":"export_all"`) {
		t.Fatalf("dry run did %d credential calls, expected one native read", reads)
	}
	out, err := x.auth.moveKeysControl(context.Background(), "42", false)
	if err != nil {
		t.Fatal(err)
	}
	var reply struct {
		Outcome string   `json:"outcome"`
		Moved   []string `json:"moved"`
	}
	if json.Unmarshal(out, &reply) != nil || reply.Outcome != "moved" || len(reply.Moved) != 1 || reply.Moved[0] != "deepseek" {
		t.Fatal(string(out))
	}
	if !ironproxy.IsToken(alice.entry("deepseek")["key"]) || alice.entry("anthropic")["key"] != "!command" {
		t.Fatalf("after the move: %v", alice.pi)
	}
	if _, err := x.auth.moveKeysControl(context.Background(), "99", false); err == nil {
		t.Fatal("a move for nobody")
	}
}

// The site AI key behind iron: a person is given their proxy token, never the
// key; a real copy from before iron, current or earlier, is replaced by it;
// the person's own key is kept; and with iron down nothing is given.
func TestSiteKeyIsGivenAsTokenBehindIron(t *testing.T) {
	x, pi := siteKeyDesk(t)
	ironDir := filepath.Join(x.dir, "iron")
	iron := newFakeIron(t, ironDir)
	alice := x.login("42", "alice")
	csrf := x.csrf(alice)
	if w := siteKeyPost(x.h, alice, csrf, "set", `{"provider":"anthropic","key":"`+anthropicKey+`"}`); w.Code != 200 {
		t.Fatal("set", w.Code, w.Body.String())
	}
	if cfg := iron.last(); cfg == "" {
		t.Fatal("iron was not told about the new site key")
	}
	pi["43"].entry = anthropicKey // a copy from before iron
	pi["44"].entry = "sk-ant-" + strings.Repeat("M", 30) + "mine"
	ctx := context.Background()
	for subject, want := range map[string]string{"42": "seeded", "43": "replaced", "44": "kept"} {
		got, err := x.auth.giveSiteKeyTo(ctx, "", subject, nil)
		if err != nil || got != want {
			t.Fatal(subject, got, err)
		}
	}
	for _, subject := range []string{"42", "43"} {
		if held := pi[subject].holds(); !ironproxy.IsToken(held) || held == anthropicKey {
			t.Fatalf("%s holds %q, not their token", subject, held)
		}
	}
	if pi["44"].holds() != "sk-ant-"+strings.Repeat("M", 30)+"mine" {
		t.Fatal("a person's own key was replaced")
	}
	if state, err := x.auth.checkSiteKeyFor(ctx, "", "43"); err != nil || state != "current" {
		t.Fatal("check", state, err)
	}
	// A second give changes nothing.
	if got, err := x.auth.giveSiteKeyTo(ctx, "", "43", nil); err != nil || got != "already_current" {
		t.Fatal("repeat", got, err)
	}
	cfg := iron.last()
	if strings.Count(cfg, "json_key: key") != 3 || !strings.Contains(cfg, "site-ai-key.json") || !strings.Contains(cfg, `host: "api.anthropic.com"`) || strings.Contains(cfg, anthropicKey) {
		t.Fatal("iron's routes for the site key:\n" + cfg)
	}
	for _, p := range pi {
		for _, req := range p.requests {
			if req["key"] == anthropicKey {
				t.Fatal("the site key itself was sent to a person's daemon")
			}
		}
	}

	// Iron down: nobody is given or checked, and no copy is made.
	iron.srv.Close()
	pi["44"].entry = ""
	if got, err := x.auth.giveSiteKeyTo(ctx, "", "44", nil); err != nil || got != "not_reached" || pi["44"].holds() != "" {
		t.Fatal("a give with iron down", got, err, pi["44"].holds())
	}
	if _, err := x.auth.checkSiteKeyFor(ctx, "", "44"); err == nil {
		t.Fatal("a check with iron down gave an answer")
	}
	if seed := x.auth.ironSeed(ctx, "45", x.auth.siteKeySeed()); seed != nil {
		t.Fatal("a first sign-in was seeded while iron is down")
	}
}

// The first sign-in's seed is the person's token.
func TestFirstSignInSeedIsTheTokenBehindIron(t *testing.T) {
	x, _ := siteKeyDesk(t)
	newFakeIron(t, filepath.Join(x.dir, "iron"))
	alice := x.login("42", "alice")
	if w := siteKeyPost(x.h, alice, x.csrf(alice), "set", `{"provider":"anthropic","key":"`+anthropicKey+`"}`); w.Code != 200 {
		t.Fatal("set", w.Code)
	}
	seed := x.auth.ironSeed(context.Background(), "45", x.auth.siteKeySeed())
	if seed == nil || !ironproxy.IsToken(seed.Key) || seed.Provider != "anthropic" || seed.record.Key != anthropicKey {
		t.Fatalf("seed %+v", seed)
	}
}

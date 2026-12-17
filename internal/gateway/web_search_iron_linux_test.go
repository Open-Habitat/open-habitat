//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

// A person's daemon for the search key routes, as it behaves with the
// gateway's token gifts: it writes what it is given and answers the key
// state, and it remembers every request body it saw.
type tokenDaemon struct {
	// onCheck runs when the daemon is asked for a trial search.
	onCheck func()
	mu      sync.Mutex
	works   map[string]bool
	file    map[string]any
	bodies  []string
	methods []string
}

func (d *tokenDaemon) serve(t *testing.T, path string) {
	ln, err := net.Listen("unix", path)
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		d.mu.Lock()
		defer d.mu.Unlock()
		d.methods = append(d.methods, r.Method+" "+r.URL.Path)
		d.bodies = append(d.bodies, string(b))
		var body map[string]any
		_ = json.Unmarshal(b, &body)
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.URL.Path == searchCheckDaemonPath:
			if d.onCheck != nil {
				defer d.onCheck()
			}
			outcome := "rejected"
			if d.works[body["key"].(string)] {
				outcome = "works"
			}
			json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "outcome": outcome})
		case r.URL.Path == searchDaemonPath:
			source, _ := body["source"].(string)
			if source == "" {
				source = "site"
			}
			if source == "site" && d.file != nil && d.file["source"] == "own" {
				json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "outcome": "kept"})
				return
			}
			d.file = map[string]any{"api_key": body["key"], "suffix": body["suffix"], "source": source}
			outcome := "seeded"
			if source == "own" {
				outcome = "saved"
			}
			json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "outcome": outcome})
		case r.URL.Path == webSearchKeyPath && r.Method == http.MethodPost:
			d.file = map[string]any{"api_key": body["key"], "source": "own"}
			fallthrough
		case r.URL.Path == webSearchKeyPath && r.Method == http.MethodGet:
			state := map[string]any{"schema_version": 1, "present": d.file != nil}
			json.NewEncoder(w).Encode(state)
		case r.URL.Path == webSearchKeyPath && r.Method == http.MethodDelete:
			d.file = nil
			json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "present": false})
		default:
			w.WriteHeader(404)
		}
	})}
	go srv.Serve(ln)
	t.Cleanup(func() { srv.Close() })
}

func (d *tokenDaemon) held() map[string]any {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.file
}

func (d *tokenDaemon) saw(substr string) bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	for _, b := range d.bodies {
		if strings.Contains(b, substr) {
			return true
		}
	}
	return false
}

// fixtureManagementToken has the shape iron's management token has: 32 bytes in hex.
var fixtureManagementToken = strings.Repeat("ab", 32)

// iron's management port as the gateway sees it, recording each reload with
// the configuration on disk at that moment.
type fakeIron struct {
	srv     *httptest.Server
	mu      sync.Mutex
	configs []string
	config  string
}

func newFakeIron(t *testing.T, dir string) *fakeIron {
	f := &fakeIron{config: filepath.Join(dir, "config.yaml")}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer "+fixtureManagementToken {
			w.WriteHeader(401)
			return
		}
		b, _ := os.ReadFile(f.config)
		f.mu.Lock()
		f.configs = append(f.configs, string(b))
		f.mu.Unlock()
		w.Write([]byte(`{"status":"ok"}`))
	}))
	t.Cleanup(f.srv.Close)
	if err := os.MkdirAll(filepath.Join(dir, "keys"), 0700); err != nil {
		t.Fatal(err)
	}
	l, _ := json.Marshal(map[string]string{"tunnel": "127.0.0.1:2", "management": strings.TrimPrefix(f.srv.URL, "http://")})
	for name, data := range map[string][]byte{"listen.json": l, "management-token": []byte(fixtureManagementToken)} {
		if err := os.WriteFile(filepath.Join(dir, name), data, 0600); err != nil {
			t.Fatal(err)
		}
	}
	return f
}

func (f *fakeIron) last() string {
	f.mu.Lock()
	defer f.mu.Unlock()
	if len(f.configs) == 0 {
		return ""
	}
	return f.configs[len(f.configs)-1]
}

func ownKeyRequest(h http.Handler, c *http.Cookie, csrf, method, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "https://host.test"+webSearchKeyPath, strings.NewReader(body))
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

// With iron running a person's key is tried by their own daemon, filed where
// only iron reads it, and replaced in their home by a token that stands for
// it; removing it removes both. Nothing the person's daemon is sent carries
// the key after the trial, and nothing is logged.
func TestWebSearchOwnKeyGoesBehindIron(t *testing.T) {
	x := newAccessHarness(t)
	var logs bytes.Buffer
	x.auth.log = CallbackLogger(&logs)
	ironDir := filepath.Join(x.dir, "iron")
	iron := newFakeIron(t, ironDir)
	dir, err := os.MkdirTemp("", "ws")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(dir) })
	socket := "/run/open-habitat/users/alice/daemon.sock"
	alice := &tokenDaemon{works: map[string]bool{"BSAalice0000000000000000Ab12": true}}
	alice.serve(t, filepath.Join(dir, "alice"))
	x.broker.routes["42"] = BrokerRoute{UID: uint32(os.Getuid()), Username: "alice", Socket: socket}
	x.auth.snapshotDial = func(ctx context.Context, path string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "unix", filepath.Join(dir, "alice"))
	}
	c := x.login("42", "alice")
	csrf := x.csrf(c)
	const key = "BSAalice0000000000000000Ab12"

	// A key the person's daemon cannot get an answer for is stored nowhere.
	if w := ownKeyRequest(x.h, c, csrf, "POST", `{"backend":"brave","key":"BSAnotworking0000000000Zz99"}`); w.Code != 409 || !strings.Contains(w.Body.String(), "search_key_rejected") {
		t.Fatal("refused key", w.Code, w.Body.String())
	}
	if _, err := os.Stat(filepath.Join(ironDir, "tokens.json")); !os.IsNotExist(err) || alice.held() != nil {
		t.Fatal("a refused key left a token or a file")
	}
	for _, body := range []string{`{"backend":"staan","key":"` + key + `"}`, `{"backend":"brave","key":"short"}`, `{"backend":"brave","key":"` + key + `","extra":1}`} {
		if w := ownKeyRequest(x.h, c, csrf, "POST", body); w.Code != 400 {
			t.Fatal("accepted", body, w.Code)
		}
	}

	w := ownKeyRequest(x.h, c, csrf, "POST", `{"backend":"brave","key":"`+key+`"}`)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"present":true`) {
		t.Fatal("save", w.Code, w.Body.String())
	}
	held := alice.held()
	token, _ := held["api_key"].(string)
	if !ironproxy.IsToken(token) || held["source"] != "own" || held["suffix"] != "Ab12" {
		t.Fatalf("the person's file holds %v", held)
	}
	stored, err := os.ReadFile(filepath.Join(ironDir, "keys", "own-search-42"))
	if err != nil || string(stored) != key {
		t.Fatal("iron's key file", string(stored), err)
	}
	if cfg := iron.last(); !strings.Contains(cfg, token) || !strings.Contains(cfg, "own-search-42") || strings.Contains(cfg, key) {
		t.Fatal("iron was not told about the token and file:\n" + cfg)
	}
	// The key crossed to the daemon once, in the trial; the save and the
	// state after it carry the token only.
	n := 0
	for _, b := range alice.bodies {
		if strings.Contains(b, key) {
			n++
		}
	}
	if n != 1 || strings.Contains(logs.String(), key[:12]) {
		t.Fatal("the key reached the daemon or the log in more places than the trial searches", n)
	}

	// The same person saving again keeps their token.
	if w := ownKeyRequest(x.h, c, csrf, "POST", `{"backend":"brave","key":"`+key+`"}`); w.Code != 200 || alice.held()["api_key"] != token {
		t.Fatal("token changed on a second save", w.Code)
	}

	if w := ownKeyRequest(x.h, c, csrf, "DELETE", ""); w.Code != 200 || alice.held() != nil {
		t.Fatal("delete", w.Code, w.Body.String())
	}
	if _, err := os.Stat(filepath.Join(ironDir, "keys", "own-search-42")); !os.IsNotExist(err) {
		t.Fatal("iron kept the key after the person removed it")
	}
	if cfg := iron.last(); strings.Contains(cfg, token) {
		t.Fatal("iron kept the token after the person removed the key:\n" + cfg)
	}
}

// Without a running iron a person's key is saved as it always was, by their
// own daemon in their own file.
func TestWebSearchOwnKeyWithoutIronIsSavedByTheDaemon(t *testing.T) {
	x := newAccessHarness(t)
	dir, err := os.MkdirTemp("", "ws")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(dir) })
	alice := &tokenDaemon{}
	alice.serve(t, filepath.Join(dir, "alice"))
	x.broker.routes["42"] = BrokerRoute{UID: uint32(os.Getuid()), Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"}
	x.auth.snapshotDial = func(ctx context.Context, path string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "unix", filepath.Join(dir, "alice"))
	}
	c := x.login("42", "alice")
	const key = "BSAalice0000000000000000Ab12"
	if w := ownKeyRequest(x.h, c, x.csrf(c), "POST", `{"backend":"brave","key":"`+key+`"}`); w.Code != 200 {
		t.Fatal("save", w.Code, w.Body.String())
	}
	if alice.held()["api_key"] != key {
		t.Fatalf("the daemon holds %v", alice.held())
	}
	if _, err := os.Stat(filepath.Join(x.dir, "iron")); !os.IsNotExist(err) {
		t.Fatal("a host without iron got an iron directory")
	}
	if w := ownKeyRequest(x.h, c, x.csrf(c), "DELETE", ""); w.Code != 200 || alice.held() != nil {
		t.Fatal("delete", w.Code)
	}
	if _, err := os.Stat(filepath.Join(x.dir, "iron")); !os.IsNotExist(err) {
		t.Fatal("a host without iron got an iron directory from a delete")
	}
}

// The site's key behind iron: each joined person is given their own token for
// it, never the key, and a changed or removed key is told to iron.
func TestSiteSearchKeyIsGivenAsTokens(t *testing.T) {
	x := newAccessHarness(t)
	var logs bytes.Buffer
	x.auth.log = CallbackLogger(&logs)
	ironDir := filepath.Join(x.dir, "iron")
	iron := newFakeIron(t, ironDir)
	dir, err := os.MkdirTemp("", "ws")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(dir) })
	daemons := map[string]*tokenDaemon{}
	sockets := map[string]string{}
	for id, name := range map[string]string{"42": "alice", "43": "bob"} {
		socket := "/run/open-habitat/users/" + name + "/daemon.sock"
		daemons[id] = &tokenDaemon{works: map[string]bool{siteBrave: true}}
		sockets[socket] = filepath.Join(dir, name)
		daemons[id].serve(t, sockets[socket])
		x.broker.routes[id] = BrokerRoute{UID: uint32(os.Getuid()), Username: name, Socket: socket}
	}
	x.auth.snapshotDial = func(ctx context.Context, path string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "unix", sockets[path])
	}
	alice := x.login("42", "alice")
	x.login("43", "bob")
	// bob has his own key behind iron already; alice has none.
	daemons["43"].file = map[string]any{"api_key": "ohp_bobsownbobsownbobsown", "suffix": "Bo11", "source": "own"}

	w := searchKeyPost(x.h, alice, x.csrf(alice), "set", `{"backend":"brave","key":"`+siteBrave+`"}`)
	if w.Code != 200 {
		t.Fatal("set", w.Code, w.Body.String())
	}
	held := daemons["42"].held()
	token, _ := held["api_key"].(string)
	if !ironproxy.IsToken(token) || held["source"] != "site" || held["suffix"] != "Kq7Z" {
		t.Fatalf("alice holds %v", held)
	}
	if daemons["43"].held()["api_key"] != "ohp_bobsownbobsownbobsown" {
		t.Fatal("bob's own key was replaced")
	}
	cfg := iron.last()
	if !strings.Contains(cfg, token) || !strings.Contains(cfg, "site-search-key.json") || strings.Contains(cfg, siteBrave) {
		t.Fatal("iron was not told to use the site's key for alice's token:\n" + cfg)
	}
	// The key crossed to a daemon only in the trial search, and to no log.
	for id, d := range daemons {
		for _, b := range d.bodies {
			var m map[string]any
			_ = json.Unmarshal([]byte(b), &m)
			if strings.Contains(b, siteBrave) && (id != "42" || m["source"] != nil || m["suffix"] != nil) {
				t.Fatalf("daemon %s was sent the key outside a trial: %s", id, b)
			}
		}
	}
	if d := daemons["43"]; len(d.bodies) != 1 || !d.saw("ohp_") {
		// bob was asked once, to take his token; a trial is the administrator's only.
		t.Fatal("bob's requests", d.bodies)
	}
	if strings.Contains(logs.String(), siteBrave[:12]) {
		t.Fatal("log carries the key")
	}
	before := len(iron.configs)
	if w := searchKeyPost(x.h, alice, x.csrf(alice), "delete", `{}`); w.Code != 200 {
		t.Fatal("delete", w.Code)
	}
	if len(iron.configs) != before+1 || strings.Contains(iron.last(), token+`"`) && strings.Contains(iron.last(), "site-search-key.json") {
		t.Fatal("iron kept routing the site key after it was removed:\n" + iron.last())
	}

	// An iron that stops after a set has begun never turns a gift into the key:
	// the person is simply not given it.
	iron.srv.Close()
	carol := Identity{Subject: "44", Username: "carol", UID: os.Getuid(), Socket: "/run/open-habitat/users/bob/daemon.sock"}
	record := searchKeyRecord{Version: 1, Backend: "brave", Key: siteBrave}
	asked := len(daemons["43"].bodies)
	if got := x.auth.giveSearchKey(context.Background(), carol, record, true); got != "unknown" || len(daemons["43"].bodies) != asked {
		t.Fatalf("a gift with iron gone: %q, %d requests more", got, len(daemons["43"].bodies)-asked)
	}
}

// A person's removal takes their key and token out of iron, so that whoever
// is later given their account name does not find them.
func TestRemovedPersonLeavesNothingBehindInIron(t *testing.T) {
	x := newAccessHarness(t)
	ironDir := filepath.Join(x.dir, "iron")
	iron := newFakeIron(t, ironDir)
	ctx := context.Background()
	store := x.auth.webSearch.iron
	token, err := store.Token(ctx, "42")
	if err != nil {
		t.Fatal(err)
	}
	other, err := store.Token(ctx, "43")
	if err != nil {
		t.Fatal(err)
	}
	if err = store.SetOwn(ctx, "42", ironproxy.Search, "ALICE-OWN-KEY-0123456"); err != nil {
		t.Fatal(err)
	}
	if err = x.auth.completeRemoval("42"); err != nil {
		t.Fatal(err)
	}
	if _, err = os.Stat(filepath.Join(ironDir, "keys", "own-search-42")); !os.IsNotExist(err) {
		t.Fatal("the removed person's key is still in iron's files")
	}
	if cfg := iron.last(); strings.Contains(cfg, token) || strings.Contains(cfg, "own-search-42") {
		t.Fatal("iron still routes the removed person's token:\n" + cfg)
	}
	if got, err := store.Token(ctx, "42"); err != nil || got == token {
		t.Fatal("a later person with the same subject-less account got the old token", got == token, err)
	}
	if got, err := store.Token(ctx, "43"); err != nil || got != other {
		t.Fatal("another person's token changed")
	}
}

// An iron that stops after a site key set has begun but before the gifts
// never turns them into the key: the set started behind iron and stays there.
func TestSiteSearchKeySetDecidesIronOnce(t *testing.T) {
	x := newAccessHarness(t)
	ironDir := filepath.Join(x.dir, "iron")
	iron := newFakeIron(t, ironDir)
	dir, err := os.MkdirTemp("", "ws")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(dir) })
	daemons := map[string]*tokenDaemon{}
	sockets := map[string]string{}
	for id, name := range map[string]string{"42": "alice", "43": "bob"} {
		socket := "/run/open-habitat/users/" + name + "/daemon.sock"
		daemons[id] = &tokenDaemon{works: map[string]bool{siteBrave: true}}
		sockets[socket] = filepath.Join(dir, name)
		daemons[id].serve(t, sockets[socket])
		x.broker.routes[id] = BrokerRoute{UID: uint32(os.Getuid()), Username: name, Socket: socket}
	}
	x.auth.snapshotDial = func(ctx context.Context, path string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "unix", sockets[path])
	}
	alice := x.login("42", "alice")
	x.login("43", "bob")
	// iron goes away while the administrator's daemon is trying the key.
	daemons["42"].onCheck = func() { go iron.srv.Close() }
	w := searchKeyPost(x.h, alice, x.csrf(alice), "set", `{"backend":"brave","key":"`+siteBrave+`"}`)
	if w.Code != 200 {
		t.Fatal("set", w.Code, w.Body.String())
	}
	for id, d := range daemons {
		if d.saw(siteBrave) && id != "42" || d.held() != nil && strings.Contains(fmt.Sprint(d.held()), siteBrave) {
			t.Fatalf("daemon %s was given the key while iron was gone: %v", id, d.held())
		}
	}
}

// Where iron has run but does not answer (it is restarting, or it failed), no
// key is saved, by a person or an administrator, and none is given at a first
// sign-in: the real key never goes into a home because iron is not there at
// the moment. Where no iron has ever run, saving is as it always was.
func TestWebSearchKeysAreNotSavedWhileIronIsDown(t *testing.T) {
	x := newAccessHarness(t)
	ironDir := filepath.Join(x.dir, "iron")
	iron := newFakeIron(t, ironDir)
	iron.srv.Close()
	dir, err := os.MkdirTemp("", "ws")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(dir) })
	alice := &tokenDaemon{works: map[string]bool{siteBrave: true}}
	alice.serve(t, filepath.Join(dir, "alice"))
	socket := "/run/open-habitat/users/alice/daemon.sock"
	x.broker.routes["42"] = BrokerRoute{UID: uint32(os.Getuid()), Username: "alice", Socket: socket}
	x.auth.snapshotDial = func(ctx context.Context, path string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "unix", filepath.Join(dir, "alice"))
	}
	c := x.login("42", "alice")

	if w := ownKeyRequest(x.h, c, x.csrf(c), "POST", `{"backend":"brave","key":"`+siteBrave+`"}`); w.Code != 503 {
		t.Fatal("a person's save while iron is down", w.Code, w.Body.String())
	}
	if w := searchKeyPost(x.h, c, x.csrf(c), "set", `{"backend":"brave","key":"`+siteBrave+`"}`); w.Code != 503 {
		t.Fatal("the administrator's set while iron is down", w.Code, w.Body.String())
	}
	if _, err := x.auth.setSiteSearchKey("42", "brave", siteBrave); err != nil {
		t.Fatal(err)
	}
	x.auth.giveSearchKeyAtFirstLogin(Identity{Subject: "42", Username: "alice", UID: os.Getuid(), Socket: socket})
	time.Sleep(200 * time.Millisecond)
	if alice.saw(siteBrave) || alice.held() != nil {
		t.Fatalf("the key reached a daemon while iron was down: %v %v", alice.held(), alice.methods)
	}
}

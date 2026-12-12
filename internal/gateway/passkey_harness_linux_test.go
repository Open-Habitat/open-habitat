//go:build linux

package gateway

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/subject"
)

// A synthetic authenticator (ADR 0041's slice-5 tests): an ECDSA P-256 key
// and authenticator data built by hand, so every field the gateway must
// check can be set wrong one at a time. It speaks WebAuthn's JSON, as a
// browser's PublicKeyCredential.toJSON() does.

const (
	flagUP = 0x01 // user present
	flagUV = 0x04 // user verified
	flagBE = 0x08 // backup eligible: a passkey that can be synced
	flagBS = 0x10 // backup state: it is synced
	flagAT = 0x40 // attested credential data follows
)

const localOrigin = "https://host.test"

type passkeyDevice struct {
	key     *ecdsa.PrivateKey
	id      []byte
	handle  []byte // the user handle the authenticator stored at creation
	counter uint32
	flags   byte
}

// tamper sets one thing wrong in an answer; the zero value changes nothing.
type tamper struct {
	origin      string
	rpID        string
	clientType  string
	challenge   string
	flags       *byte
	handle      []byte
	noHandle    bool
	id          []byte
	badSig      bool
	crossOrigin bool
}

func newDevice(t *testing.T, synced bool) *passkeyDevice {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	id := make([]byte, 32)
	rand.Read(id)
	d := &passkeyDevice{key: key, id: id, flags: flagUP | flagUV}
	if synced {
		d.flags |= flagBE | flagBS
	} else {
		// A device-bound key counts its signatures.
		d.counter = 1
	}
	return d
}

func b64(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }

func cborHead(major byte, n int) []byte {
	switch {
	case n < 24:
		return []byte{major<<5 | byte(n)}
	case n < 256:
		return []byte{major<<5 | 24, byte(n)}
	}
	return []byte{major<<5 | 25, byte(n >> 8), byte(n)}
}
func cborBytes(b []byte) []byte { return append(cborHead(2, len(b)), b...) }
func cborText(s string) []byte  { return append(cborHead(3, len(s)), s...) }
func cborInt(n int) []byte {
	if n < 0 {
		return cborHead(1, -1-n)
	}
	return cborHead(0, n)
}

// coseKey is the public key as an authenticator writes it: an EC2 key for
// ES256 on P-256.
func (d *passkeyDevice) coseKey() []byte {
	x, y := d.key.PublicKey.X.FillBytes(make([]byte, 32)), d.key.PublicKey.Y.FillBytes(make([]byte, 32))
	out := cborHead(5, 5)
	out = append(append(out, cborInt(1)...), cborInt(2)...)
	out = append(append(out, cborInt(3)...), cborInt(-7)...)
	out = append(append(out, cborInt(-1)...), cborInt(1)...)
	out = append(append(out, cborInt(-2)...), cborBytes(x)...)
	out = append(append(out, cborInt(-3)...), cborBytes(y)...)
	return out
}

func rpIDOf(origin string) string {
	host := strings.TrimPrefix(origin, "https://")
	if i := strings.IndexByte(host, ':'); i >= 0 {
		host = host[:i]
	}
	return host
}

func (d *passkeyDevice) authData(tw tamper, flags byte, attested bool) []byte {
	rp := rpIDOf(localOrigin)
	if tw.rpID != "" {
		rp = tw.rpID
	}
	if tw.flags != nil {
		flags = *tw.flags
	}
	hash := sha256.Sum256([]byte(rp))
	out := append([]byte{}, hash[:]...)
	out = append(out, flags)
	out = binary.BigEndian.AppendUint32(out, d.counter)
	if attested {
		out = append(out, make([]byte, 16)...) // AAGUID: none
		out = binary.BigEndian.AppendUint16(out, uint16(len(d.id)))
		out = append(out, d.id...)
		out = append(out, d.coseKey()...)
	}
	return out
}

func clientData(typ, challenge string, tw tamper) []byte {
	origin := localOrigin
	if tw.origin != "" {
		origin = tw.origin
	}
	if tw.clientType != "" {
		typ = tw.clientType
	}
	if tw.challenge != "" {
		challenge = tw.challenge
	}
	b, _ := json.Marshal(map[string]any{"type": typ, "challenge": challenge, "origin": origin, "crossOrigin": tw.crossOrigin})
	return b
}

// create answers a registration ceremony's options.
func (d *passkeyDevice) create(t *testing.T, options json.RawMessage, tw tamper) json.RawMessage {
	t.Helper()
	var o struct {
		Challenge string `json:"challenge"`
		User      struct {
			ID string `json:"id"`
		} `json:"user"`
	}
	if err := json.Unmarshal(options, &o); err != nil || o.Challenge == "" {
		t.Fatalf("creation options: %s", options)
	}
	handle, err := base64.RawURLEncoding.DecodeString(o.User.ID)
	if err != nil || len(handle) == 0 {
		t.Fatalf("user handle in %s", options)
	}
	d.handle = handle
	authData := d.authData(tw, d.flags|flagAT, true)
	object := cborHead(5, 3)
	object = append(append(object, cborText("fmt")...), cborText("none")...)
	object = append(append(object, cborText("attStmt")...), cborHead(5, 0)...)
	object = append(append(object, cborText("authData")...), cborBytes(authData)...)
	out, _ := json.Marshal(map[string]any{
		"id": b64(d.id), "rawId": b64(d.id), "type": "public-key", "authenticatorAttachment": "platform",
		"response":               map[string]any{"clientDataJSON": b64(clientData("webauthn.create", o.Challenge, tw)), "attestationObject": b64(object), "transports": []string{"internal", "hybrid"}},
		"clientExtensionResults": map[string]any{},
	})
	return out
}

// get answers an assertion ceremony's options. A device-bound key's
// counter moves forward with every signature.
func (d *passkeyDevice) get(t *testing.T, options json.RawMessage, tw tamper) json.RawMessage {
	t.Helper()
	var o struct {
		Challenge string `json:"challenge"`
	}
	if err := json.Unmarshal(options, &o); err != nil || o.Challenge == "" {
		t.Fatalf("request options: %s", options)
	}
	if d.counter != 0 {
		d.counter++
	}
	authData := d.authData(tw, d.flags, false)
	client := clientData("webauthn.get", o.Challenge, tw)
	clientHash := sha256.Sum256(client)
	digest := sha256.Sum256(append(append([]byte{}, authData...), clientHash[:]...))
	sig, err := ecdsa.SignASN1(rand.Reader, d.key, digest[:])
	if err != nil {
		t.Fatal(err)
	}
	if tw.badSig {
		other, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
		sig, _ = ecdsa.SignASN1(rand.Reader, other, digest[:])
	}
	id, handle := d.id, d.handle
	if tw.id != nil {
		id = tw.id
	}
	if tw.handle != nil {
		handle = tw.handle
	}
	response := map[string]any{"clientDataJSON": b64(client), "authenticatorData": b64(authData), "signature": b64(sig)}
	if !tw.noHandle {
		response["userHandle"] = b64(handle)
	}
	out, _ := json.Marshal(map[string]any{"id": b64(id), "rawId": b64(id), "type": "public-key", "response": response, "clientExtensionResults": map[string]any{}})
	return out
}

// localBroker is the broker as a local installation's gateway meets it:
// bindings, the sockets ensure brings up, and root's one sign-in grant.
type localBroker struct {
	mu     sync.Mutex
	now    func() time.Time
	routes map[string]BrokerRoute
	active map[string]bool // subjects whose sockets are up
	taken  map[string]bool // account names the host already has
	grant  *testGrant
	ops    []string
	uid    uint32
	// Faults, each for the next redemption only unless noted.
	redeemLost   bool  // the broker commits and its reply never arrives
	redeemDown   bool  // the broker is not reached and commits nothing
	redeemRefuse error // the broker refuses, definitely
	lookupDown   bool  // lookups fail while set
	ensureDown   bool  // ensure fails while set
	hook         func(op, id string)
}

type testGrant struct {
	secret, kind, subject, account, suggested string
	expires                                   time.Time
	used                                      bool
	actor                                     string
	administrator                             bool
}

func newLocalBroker(now func() time.Time) *localBroker {
	return &localBroker{now: now, routes: map[string]BrokerRoute{}, active: map[string]bool{}, taken: map[string]bool{"ops": true, "root": true}, uid: 2000}
}

func (b *localBroker) seen(op, id string) {
	b.ops = append(b.ops, op+" "+id)
	if b.hook != nil {
		b.hook(op, id)
	}
}

func (b *localBroker) opsOf(id string) []string {
	b.mu.Lock()
	defer b.mu.Unlock()
	var out []string
	for _, op := range b.ops {
		if name, who, _ := strings.Cut(op, " "); who == id {
			out = append(out, name)
		}
	}
	return out
}

// mint is `host sign-in-link`: a setup grant while there is no owner, a
// recovery grant for the owner afterwards. A new grant ends the earlier.
func (b *localBroker) mint() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	raw := make([]byte, 32)
	rand.Read(raw)
	g := &testGrant{secret: b64(raw), kind: GrantSetup, suggested: "ops", expires: b.now().Add(30 * time.Minute)}
	for id, r := range b.routes {
		g.kind, g.subject, g.account, g.suggested = GrantRecovery, id, r.Username, ""
	}
	b.grant = g
	return g.secret
}

func (b *localBroker) live(secret string) (*testGrant, error) {
	g := b.grant
	switch {
	case g == nil || g.secret != secret:
		return nil, GrantInvalid
	case g.used:
		return nil, GrantUsed
	case !b.now().Before(g.expires):
		return nil, GrantExpired
	}
	return g, nil
}

func (g *testGrant) view() SignInGrant {
	return SignInGrant{Kind: g.kind, Expires: g.expires, Subject: g.subject, Account: g.account, Suggested: g.suggested, Actor: g.actor, Administrator: g.administrator}
}

func (b *localBroker) GrantDescribe(_ context.Context, secret string) (SignInGrant, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.seen("grant_describe", "")
	g, err := b.live(secret)
	if err != nil {
		return SignInGrant{}, err
	}
	return g.view(), nil
}

func (b *localBroker) GrantNameCheck(_ context.Context, secret, candidate string) (AccountNameCheck, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.seen("grant_name_check", "")
	g, err := b.live(secret)
	if err != nil {
		return AccountNameCheck{}, err
	}
	if g.kind != GrantSetup && g.kind != GrantInvite {
		return AccountNameCheck{}, GrantRequest
	}
	switch {
	case candidate != strings.ToLower(candidate) || strings.ContainsAny(candidate, " /."):
		return AccountNameCheck{State: "invalid", Alternatives: []string{}}, nil
	case b.taken[candidate]:
		return AccountNameCheck{State: "taken", Alternatives: []string{candidate + "-habitat", candidate + "-web"}}, nil
	}
	return AccountNameCheck{State: "free", Alternatives: []string{}}, nil
}

func (b *localBroker) GrantRedeem(_ context.Context, secret, id, account string, _ uint64) (SignInGrant, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.seen("grant_redeem", id)
	lost, down, refuse := b.redeemLost, b.redeemDown, b.redeemRefuse
	b.redeemLost, b.redeemDown, b.redeemRefuse = false, false, nil
	if down {
		return SignInGrant{}, BrokerTransport
	}
	g, err := b.live(secret)
	if err != nil {
		return SignInGrant{}, err
	}
	if refuse != nil {
		return SignInGrant{}, refuse
	}
	if g.kind == GrantSetup || g.kind == GrantInvite {
		if b.taken[account] {
			return SignInGrant{}, BrokerNameCollision
		}
		b.uid++
		b.routes[id] = BrokerRoute{UID: b.uid, Username: account, Socket: "/run/open-habitat/users/" + account + "/daemon.sock"}
		b.taken[account] = true
		g.subject, g.account, g.suggested = id, account, ""
	} else if id != g.subject {
		return SignInGrant{}, BrokerDenied
	}
	g.used = true
	if lost {
		return SignInGrant{}, BrokerTransport
	}
	out := g.view()
	out.Redeemed = true
	return out, nil
}

func (b *localBroker) Exchange(_ context.Context, r BrokerRequest) (BrokerReply, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.seen(r.Operation, r.ID)
	route, ok := b.routes[r.ID]
	if !ok {
		return BrokerReply{}, BrokerDenied
	}
	switch r.Operation {
	case "ensure":
		if b.ensureDown {
			return BrokerReply{}, BrokerStateUnavailable
		}
		// A local person's ensure creates nothing and carries nothing.
		if r.Candidate != "" || r.DefaultLimitBytes != 0 {
			return BrokerReply{}, BrokerInvalidReply
		}
		b.active[r.ID] = true
	case "authorize":
		if !b.active[r.ID] {
			return BrokerReply{}, BrokerStateUnavailable
		}
	}
	return BrokerReply{Route: &route, Epoch: 1, Generation: 1}, nil
}

func (b *localBroker) ListBound(context.Context) ([]BoundUser, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	var out []BoundUser
	for id, r := range b.routes {
		out = append(out, BoundUser{ID: id, Username: r.Username})
	}
	return out, nil
}

func (b *localBroker) LookupBound(_ context.Context, id string) (bool, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.seen("lookup", id)
	if b.lookupDown {
		return false, ErrBrokerUnavailable
	}
	_, ok := b.routes[id]
	return ok, nil
}

// localHarness is a gateway whose installation signs people in locally,
// with its three records in real private files, so a test can stop it and
// start it again on what it wrote.
type localHarness struct {
	t      *testing.T
	h      http.Handler
	a      *Auth
	broker *localBroker
	now    *time.Time
	log    *lockedLog
	dir    string
	peers  int
}

func newLocalHarness(t *testing.T) *localHarness {
	t.Helper()
	now := time.Date(2026, 12, 4, 9, 0, 0, 0, time.UTC)
	x := &localHarness{t: t, now: &now, log: &lockedLog{}, dir: t.TempDir()}
	x.broker = newLocalBroker(func() time.Time { return *x.now })
	x.start()
	return x
}

func (x *localHarness) file(name string) string { return filepath.Join(x.dir, name) }

// start makes a gateway from the files, as a restart does: ceremonies and
// everything else in memory are gone.
func (x *localHarness) start() {
	x.t.Helper()
	a, err := NewAuth(OAuthConfig{SignIn: "local", Origin: localOrigin}, AuthOptions{Sink: &fakeSink{}, Broker: x.broker, Now: func() time.Time { return *x.now }, Log: CallbackLogger(x.log), SessionFile: x.file("sessions.json"), AdminFile: x.file("administration.json"), LocalFile: x.file("local-identities.json")})
	if err != nil {
		x.t.Fatal(err)
	}
	x.a, x.h = a, NewWithAuth("", a)
}

func (x *localHarness) advance(d time.Duration) { *x.now = x.now.Add(d) }

// events are the journal lines of one event so far.
func (x *localHarness) events(event string) []map[string]any {
	var out []map[string]any
	for _, line := range strings.Split(strings.TrimSpace(x.log.String()), "\n") {
		var m map[string]any
		if json.Unmarshal([]byte(line), &m) == nil && m["event"] == event {
			out = append(out, m)
		}
	}
	return out
}

// lastReason is the reason of the latest journal line of event.
func (x *localHarness) lastReason(event string) string {
	e := x.events(event)
	if len(e) == 0 {
		return ""
	}
	reason, _ := e[len(e)-1]["reason"].(string)
	return reason
}

// testBrowser is one browser profile: its cookies, and the CSRF token of
// the session it holds.
type testBrowser struct {
	x       *localHarness
	cookies map[string]string
	csrf    string
	agent   string
	// peer is the address the browser connects from; sign-in starts are
	// rate-limited per peer.
	peer string
}

func (x *localHarness) browser() *testBrowser {
	x.peers++
	return &testBrowser{x: x, cookies: map[string]string{}, peer: fmt.Sprintf("198.51.100.%d:40000", x.peers), agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"}
}

func (b *testBrowser) do(method, path string, body any) *httptest.ResponseRecorder {
	b.x.t.Helper()
	var reader *bytes.Reader
	if body != nil {
		raw, err := json.Marshal(body)
		if err != nil {
			b.x.t.Fatal(err)
		}
		reader = bytes.NewReader(raw)
	} else {
		reader = bytes.NewReader(nil)
	}
	r := httptest.NewRequest(method, localOrigin+path, reader)
	r.Header.Set("User-Agent", b.agent)
	r.RemoteAddr = b.peer
	for name, value := range b.cookies {
		r.AddCookie(&http.Cookie{Name: name, Value: value})
	}
	if method == http.MethodPost {
		r.Header.Set("Origin", localOrigin)
		if body != nil {
			r.Header.Set("Content-Type", "application/json")
		}
		if b.csrf != "" {
			r.Header.Set("X-Agent-Host-CSRF", b.csrf)
		}
	}
	w := httptest.NewRecorder()
	b.x.h.ServeHTTP(w, r)
	for _, c := range w.Result().Cookies() {
		if c.MaxAge < 0 {
			delete(b.cookies, c.Name)
		} else {
			b.cookies[c.Name] = c.Value
		}
	}
	return w
}

func (b *testBrowser) post(path string, body any) *httptest.ResponseRecorder {
	return b.do(http.MethodPost, path, body)
}
func (b *testBrowser) get(path string) *httptest.ResponseRecorder {
	return b.do(http.MethodGet, path, nil)
}

func decode(t *testing.T, w *httptest.ResponseRecorder) map[string]json.RawMessage {
	t.Helper()
	var m map[string]json.RawMessage
	if err := json.Unmarshal(w.Body.Bytes(), &m); err != nil {
		t.Fatalf("reply %d: %s", w.Code, w.Body.String())
	}
	return m
}

func codeOf(w *httptest.ResponseRecorder) string {
	var body struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &body)
	return body.Error.Code
}

func text(raw json.RawMessage) string {
	var s string
	_ = json.Unmarshal(raw, &s)
	return s
}

// signedIn reads the session the browser holds, and with it the CSRF token
// its writes need. It is false when the gateway honours no session.
func (b *testBrowser) signedIn() bool {
	b.x.t.Helper()
	w := b.get("/auth/session")
	if w.Code != 200 {
		b.csrf = ""
		return false
	}
	b.csrf = text(decode(b.x.t, w)["csrf"])
	return true
}

// begin starts a ceremony and returns its id and options.
func (b *testBrowser) begin(path string, body any) (string, json.RawMessage) {
	b.x.t.Helper()
	w := b.post(path, body)
	if w.Code != 200 {
		b.x.t.Fatalf("%s: %d %s", path, w.Code, w.Body.String())
	}
	m := decode(b.x.t, w)
	return text(m["ceremony"]), m["options"]
}

// setup opens root's setup link and becomes the owner with d.
func (b *testBrowser) setup(d *passkeyDevice, secret, account, name string) *httptest.ResponseRecorder {
	b.x.t.Helper()
	id, options := b.begin("/auth/setup/begin", map[string]any{"secret": secret, "account": account, "display_name": name})
	return b.post("/auth/setup/finish", map[string]any{"ceremony": id, "credential": d.create(b.x.t, options, tamper{}), "name": "First passkey"})
}

// signIn signs in with d, wrong in the way tw says.
func (b *testBrowser) signIn(d *passkeyDevice, tw tamper) *httptest.ResponseRecorder {
	b.x.t.Helper()
	id, options := b.begin("/auth/passkey/sign-in/begin", nil)
	return b.post("/auth/passkey/sign-in/finish", map[string]any{"ceremony": id, "credential": d.get(b.x.t, options, tw)})
}

// owner sets an installation up: root's link, an owner named Aino with one
// passkey, signed in in the returned browser.
func (x *localHarness) owner(synced bool) (*testBrowser, *passkeyDevice, string) {
	x.t.Helper()
	b, d := x.browser(), newDevice(x.t, synced)
	w := b.setup(d, x.broker.mint(), "aino", "Aino Virtanen")
	if w.Code != 200 || !b.signedIn() {
		x.t.Fatalf("owner setup: %d %s", w.Code, w.Body.String())
	}
	x.a.mu.Lock()
	defer x.a.mu.Unlock()
	for id := range x.a.people {
		return b, d, id
	}
	x.t.Fatal("no owner record")
	return nil, nil, ""
}

// add saves one more passkey in the browser's session.
func (b *testBrowser) add(d *passkeyDevice, name string) *httptest.ResponseRecorder {
	b.x.t.Helper()
	id, options := b.begin("/auth/passkeys/add/begin", nil)
	return b.post("/auth/passkeys/add/finish", map[string]any{"ceremony": id, "credential": d.create(b.x.t, options, tamper{}), "name": name})
}

// verify makes a new passkey assertion in the browser's session.
func (b *testBrowser) verify(d *passkeyDevice, tw tamper) *httptest.ResponseRecorder {
	b.x.t.Helper()
	id, options := b.begin("/auth/passkey/verify/begin", nil)
	return b.post("/auth/passkey/verify/finish", map[string]any{"ceremony": id, "credential": d.get(b.x.t, options, tw)})
}

type listedPasskey struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Current bool   `json:"current"`
	Synced  bool   `json:"synced"`
}

// passkeys is the browser's own list and what its session may do with it.
func (b *testBrowser) passkeys() ([]listedPasskey, string) {
	b.x.t.Helper()
	w := b.get("/auth/passkeys")
	if w.Code != 200 {
		b.x.t.Fatalf("passkey list: %d %s", w.Code, w.Body.String())
	}
	m := decode(b.x.t, w)
	var list []listedPasskey
	if err := json.Unmarshal(m["passkeys"], &list); err != nil {
		b.x.t.Fatal(err)
	}
	return list, text(m["change"])
}

// link moves the browser's session to another browser by a device link.
func (b *testBrowser) link() *testBrowser {
	b.x.t.Helper()
	w := b.post("/auth/link", nil)
	if w.Code != 200 {
		b.x.t.Fatalf("mint link: %d %s", w.Code, w.Body.String())
	}
	other := b.x.browser()
	other.agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36"
	if w := other.post("/auth/link/redeem", map[string]any{"token": text(decode(b.x.t, w)["token"])}); w.Code != 204 {
		b.x.t.Fatalf("redeem link: %d %s", w.Code, w.Body.String())
	}
	if !other.signedIn() {
		b.x.t.Fatal("link session not honoured")
	}
	return other
}

func subjectHandle(id string) ([]byte, bool) { return subject.LocalHandle(id) }
func localSubjectOf(handle []byte) string    { return subject.NewLocal(handle) }

package gateway

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"math"
	"net/http"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

// The trusted CLI for Microsoft connections held in the companion (ADR 0042,
// contracts/v1/microsoft-cli.schema.json). The CLI holds no session and no
// standing authority: it asks for one operation, shows the person a short
// code, and the person confirms that code and that operation in an
// authenticated Settings session. Only then does the gateway run the one
// operation, tied to the CLI's transaction, and only while the confirming
// session and the person's admission last. A process of the person's UID
// that starts a transaction gains nothing a Settings confirmation of the
// shown operation does not give, and never a token.
//
// The same transactions carry the web-search operations on the person's
// Brave Search key in protected storage (web_search_protected_linux.go).
// web-search-key brings the new key in its begin request; the gateway keeps
// it in this table's memory only until the person confirms or the
// transaction ends, hands it to the companion once, and shows it to no one:
// the claim names the operation only.
const (
	microsoftCLIBeginPath   = "/api/v1/cli/microsoft/begin"
	microsoftCLIRunPath     = "/api/v1/cli/microsoft/run"
	microsoftCLIConfirmPath = "/api/v1/account/microsoft/cli"

	// An unconfirmed transaction lives as long as a person needs to open
	// Settings and type the code.
	cliTxUnconfirmed = 5 * time.Minute
	// A move waits for Microsoft's device code (15 minutes) and the cutover.
	cliTxRunning = 20 * time.Minute
	// A finished outcome stays readable for a lost reply.
	cliTxFinished = 2 * time.Minute
	// Begin is anonymous, so the table is bounded and refuses when full.
	cliTxMax = 64
	// Wrong codes per person before claims are refused for the window. The
	// code space is 28^8, so guessing a live code is out of reach.
	cliMissLimit  = 10
	cliMissWindow = 10 * time.Minute
)

// cliCodeAlphabet has no vowels (no words), no 0/O/1/I and no letter
// Microsoft's own codes would make easy to confuse with it.
const cliCodeAlphabet = "BCDFGHJKLMNPQRSTVWXZ23456789"

var microsoftConnectionName = regexp.MustCompile(`^[a-z0-9._%+-]{1,64}@[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})+~[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

const (
	txUnconfirmed = "unconfirmed"
	txClaimed     = "claimed"
	txRunning     = "running"
	txDone        = "done"
	txDenied      = "denied"
	txFailed      = "failed"
)

type cliTx struct {
	key             string // hex SHA-256 of the transaction secret
	code            string // eight characters, no separator
	op, conn, level string
	state, reason   string
	expires         time.Time
	// The claiming Settings session: its store key and public id, and the
	// identity it was issued for. Every step checks it is still alive.
	claimKey, claimID string
	identity          Identity
	connections       []secrets.MicrosoftConnectionView
	kept              []string
	// searchKey is a web-search-key's new key until it runs or the
	// transaction ends; protected is a finished web-search operation's state.
	searchKey string
	protected secrets.EgressState
	signIn    *cliSignIn
	busy      bool
	// started: a companion sign-in runs under this transaction's binding
	// and must be ended if the transaction is.
	started bool
}

type cliSignIn struct {
	State     string `json:"state"`
	UserCode  string `json:"user_code,omitempty"`
	URI       string `json:"verification_uri,omitempty"`
	ExpiresIn int    `json:"expires_in,omitempty"`
	expiresAt time.Time
}

type cliMiss struct {
	count int
	since time.Time
}

// microsoftHolder runs the daemon's hold or unhold of one connection and
// returns the synced directories a hold left in the home.
type microsoftHolder func(ctx context.Context, m Identity, action, name string) ([]string, error)

var (
	errHoldRefused = errors.New("daemon refused the change")
	errHoldMissing = errors.New("daemon has no such connection")
)

type microsoftCLI struct {
	a      *Auth
	call   microsoftCompanionCaller
	hold   microsoftHolder
	mu     sync.Mutex
	txs    map[string]*cliTx
	misses map[string]cliMiss
	// Companion and broker calls share the broker's few authorization
	// slots with sign-in and withdrawal, as the other companion routes do.
	slots chan struct{}
}

func newMicrosoftCLI(a *Auth, call microsoftCompanionCaller, hold microsoftHolder) *microsoftCLI {
	if hold == nil {
		hold = a.daemonHold
	}
	return &microsoftCLI{a: a, call: call, hold: hold, txs: map[string]*cliTx{}, misses: map[string]cliMiss{}, slots: make(chan struct{}, 2)}
}

func registerMicrosoftCLI(mux *http.ServeMux, c *microsoftCLI) {
	mux.HandleFunc(microsoftCLIBeginPath, c.begin)
	mux.HandleFunc(microsoftCLIRunPath, c.run)
	mux.HandleFunc(microsoftCLIConfirmPath, c.settings)
}

// txSession is the companion's opaque sign-in binding for a transaction,
// distinct from every Settings session's.
func txSession(t *cliTx) string {
	sum := sha256.Sum256([]byte("open-habitat microsoft cli transaction\x00" + t.key))
	return hex.EncodeToString(sum[:])
}

func txKey(secret string) string {
	sum := sha256.Sum256([]byte("open-habitat microsoft cli secret\x00" + secret))
	return hex.EncodeToString(sum[:])
}

// cliPost checks the shape every CLI and Settings request here shares and
// decodes a bounded JSON body. A refusal has been written.
func (c *microsoftCLI) cliPost(w http.ResponseWriter, r *http.Request, path string, limit int64, out any) bool {
	return c.cliShape(w, r, path) && cliDecode(w, r, limit, out)
}

func (c *microsoftCLI) cliShape(w http.ResponseWriter, r *http.Request, path string) bool {
	if r.URL.RawPath != "" || r.URL.ForceQuery || r.URL.RawQuery != "" || len(r.TransferEncoding) != 0 || !c.a.exact(r, path) {
		safe(w, http.StatusBadRequest, "invalid_request")
		return false
	}
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		safe(w, http.StatusMethodNotAllowed, "method_not_allowed")
		return false
	}
	if r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 {
		safe(w, http.StatusUnsupportedMediaType, "unsupported_media_type")
		return false
	}
	return true
}

func cliDecode(w http.ResponseWriter, r *http.Request, limit int64, out any) bool {
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, limit))
	d.DisallowUnknownFields()
	if d.Decode(out) != nil || d.Decode(new(json.RawMessage)) != io.EOF {
		safe(w, http.StatusBadRequest, "invalid_request")
		return false
	}
	return true
}

// validOperation says whether a request names exactly what op needs.
func validOperation(op, conn, level, key string) bool {
	if conn != "" && (len(conn) > 300 || !microsoftConnectionName.MatchString(conn)) {
		return false
	}
	if key != "" && op != "web-search-key" {
		return false
	}
	switch op {
	case "web-search-status", "web-search-disconnect":
		return conn == "" && level == ""
	case "web-search-key":
		return conn == "" && level == "" && validProtectedKey(key)
	case "status":
		return conn == "" && level == ""
	case "disconnect":
		return conn != "" && level == ""
	case "move":
		return conn != "" && slices.Contains([]string{"full", "nosend", "drafts", "read"}, level)
	}
	return false
}

// sweepLocked drops expired transactions and ends a sign-in one began.
func (c *microsoftCLI) sweepLocked(now time.Time) {
	for k, t := range c.txs {
		if !now.Before(t.expires) && !t.busy {
			delete(c.txs, k)
			c.endSignIn(t)
		}
	}
	for k, m := range c.misses {
		if now.Sub(m.since) >= cliMissWindow {
			delete(c.misses, k)
		}
	}
}

// endSession fails every transaction session claimed, ending a sign-in one
// began; the gateway calls it however the session ends.
func (c *microsoftCLI) endSession(id string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, t := range c.txs {
		if t.claimID == id {
			c.finishLocked(t, txFailed, "session_ended")
		}
	}
}

// endSignIn cancels the companion sign-in a transaction began, on its own
// deadline. The companion leaves another binding's attempt alone.
func (c *microsoftCLI) endSignIn(t *cliTx) {
	if !t.started {
		return
	}
	t.started = false
	m, session := t.identity, txSession(t)
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_, _ = c.call(ctx, m.Username, m.UID, secrets.MicrosoftCall{Operation: "session-end", Session: session})
	}()
}

func (c *microsoftCLI) newCode() (string, error) {
	out := make([]byte, 0, 8)
	b := make([]byte, 1)
	for len(out) < 8 {
		if _, err := io.ReadFull(c.a.random, b); err != nil {
			return "", err
		}
		// Rejection sampling keeps every character equally likely.
		if int(b[0]) >= 256-256%len(cliCodeAlphabet) {
			continue
		}
		out = append(out, cliCodeAlphabet[int(b[0])%len(cliCodeAlphabet)])
	}
	return string(out), nil
}

func showCode(code string) string { return code[:4] + "-" + code[4:] }

// begin is the CLI's anonymous request for one operation. It carries no
// authority: the transaction does nothing until a person confirms its code.
func (c *microsoftCLI) begin(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	var body struct {
		Operation  string `json:"operation"`
		Connection string `json:"connection"`
		Level      string `json:"level"`
		Key        string `json:"key"`
	}
	// A browser page always sends Origin on POST; the CLI never does.
	if len(r.Header.Values("Origin")) != 0 {
		safe(w, http.StatusForbidden, "origin_denied")
		return
	}
	if !c.cliPost(w, r, microsoftCLIBeginPath, 1<<10, &body) {
		return
	}
	if !validOperation(body.Operation, body.Connection, body.Level, body.Key) {
		safe(w, http.StatusBadRequest, "invalid_request")
		return
	}
	raw := make([]byte, 32)
	if _, err := io.ReadFull(c.a.random, raw); err != nil {
		safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
		return
	}
	secret := base64.RawURLEncoding.EncodeToString(raw)
	now := c.a.now()
	c.mu.Lock()
	defer c.mu.Unlock()
	c.sweepLocked(now)
	if len(c.txs) >= cliTxMax {
		safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
		return
	}
	var code string
	for tries := 0; ; tries++ {
		next, err := c.newCode()
		if err != nil || tries == 8 {
			safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
			return
		}
		taken := false
		for _, t := range c.txs {
			taken = taken || t.code == next
		}
		if !taken {
			code = next
			break
		}
	}
	t := &cliTx{key: txKey(secret), code: code, op: body.Operation, conn: body.Connection, level: body.Level, searchKey: body.Key, state: txUnconfirmed, expires: now.Add(cliTxUnconfirmed)}
	c.txs[t.key] = t
	if t.searchKey != "" {
		// A key must not outlive an abandoned transaction waiting for the
		// next CLI request to sweep it.
		time.AfterFunc(cliTxUnconfirmed+time.Second, func() {
			c.mu.Lock()
			c.sweepLocked(c.a.now())
			c.mu.Unlock()
		})
	}
	c.a.log.Info("microsoft_cli", "outcome", "begun", "operation", t.op)
	writeJSON(w, map[string]any{"schema_version": 1, "transaction": secret, "code": showCode(code), "expires_in": int(cliTxUnconfirmed / time.Second)})
}

func secondsLeft(now, until time.Time) int {
	left := int(math.Ceil(until.Sub(now).Seconds()))
	if left < 1 {
		return 1
	}
	return left
}

// view is what the CLI's read shows; caller holds c.mu.
func (c *microsoftCLI) viewLocked(t *cliTx, now time.Time) map[string]any {
	out := map[string]any{"schema_version": 1, "operation": t.op}
	if t.conn != "" {
		out["connection"] = t.conn
	}
	state := t.state
	if state == txClaimed {
		state = txUnconfirmed
	}
	out["state"] = state
	switch state {
	case txUnconfirmed, txRunning:
		out["expires_in"] = secondsLeft(now, t.expires)
	case txFailed:
		out["reason"] = t.reason
	case txDone:
		if t.op == "status" {
			conns := t.connections
			if conns == nil {
				conns = []secrets.MicrosoftConnectionView{}
			}
			out["connections"] = conns
		}
		if len(t.kept) > 0 {
			out["kept_directories"] = t.kept
		}
		if t.protected != "" {
			out["protected_state"] = t.protected
		}
	}
	if state == txRunning && t.signIn != nil {
		s := *t.signIn
		if s.State == secrets.SignInWaiting {
			if !now.Before(s.expiresAt) {
				s = cliSignIn{State: secrets.SignInCompleting}
			} else {
				s.ExpiresIn = secondsLeft(now, s.expiresAt)
			}
		}
		out["sign_in"] = s
	}
	return out
}

// finishLocked ends t once; a later outcome (a step finishing after a
// cancel) changes nothing but still ends a sign-in t began.
func (c *microsoftCLI) finishLocked(t *cliTx, state, reason string) {
	t.searchKey = ""
	if t.state == txDone || t.state == txDenied || t.state == txFailed {
		c.endSignIn(t)
		return
	}
	t.state, t.reason, t.signIn = state, reason, nil
	t.expires = c.a.now().Add(cliTxFinished)
	if state != txRunning {
		c.endSignIn(t)
	}
}

// run is the CLI's read of its transaction, which also advances a move.
// Holding the transaction secret gives only what the person confirmed.
func (c *microsoftCLI) run(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	var body struct {
		Transaction string `json:"transaction"`
		Action      string `json:"action"`
	}
	if len(r.Header.Values("Origin")) != 0 {
		safe(w, http.StatusForbidden, "origin_denied")
		return
	}
	if !c.cliPost(w, r, microsoftCLIRunPath, 512, &body) {
		return
	}
	if len(body.Transaction) != 43 || (body.Action != "poll" && body.Action != "cancel") {
		safe(w, http.StatusBadRequest, "invalid_request")
		return
	}
	key := txKey(body.Transaction)
	c.mu.Lock()
	now := c.a.now()
	c.sweepLocked(now)
	t := c.txs[key]
	if t == nil {
		c.mu.Unlock()
		safe(w, http.StatusNotFound, "transaction_unknown")
		return
	}
	if body.Action == "cancel" {
		switch t.state {
		case txUnconfirmed, txClaimed, txRunning:
			c.finishLocked(t, txFailed, "cancelled")
		}
		out := c.viewLocked(t, now)
		c.mu.Unlock()
		writeJSON(w, out)
		return
	}
	if t.state != txRunning || t.busy {
		out := c.viewLocked(t, now)
		if t.state == txRunning && !c.a.sessionAlive(t.claimKey, t.claimID, t.identity) {
			// A cached Microsoft code is not shown past the session.
			delete(out, "sign_in")
		}
		c.mu.Unlock()
		writeJSON(w, out)
		return
	}
	t.busy = true
	c.mu.Unlock()
	select {
	case c.slots <- struct{}{}:
		c.advance(r.Context(), t)
		<-c.slots
	default:
	}
	c.mu.Lock()
	t.busy = false
	if t.state == txRunning && !c.a.now().Before(t.expires) {
		c.finishLocked(t, txFailed, "expired")
	}
	out := c.viewLocked(t, c.a.now())
	c.mu.Unlock()
	writeJSON(w, out)
}

// authorize says the transaction still runs, the broker's word that the
// person is still admitted with the binding the confirming session was
// issued for, and that session is still alive. Its reply's counters let a caller detect a rebinding during a call.
func (c *microsoftCLI) authorize(ctx context.Context, t *cliTx) (BrokerReply, bool) {
	// A cancel, the session's end or expiry fences every later step.
	c.mu.Lock()
	running := t.state == txRunning && c.a.now().Before(t.expires)
	c.mu.Unlock()
	if !running || c.a.broker == nil {
		return BrokerReply{}, false
	}
	reply, err := c.a.broker.Exchange(ctx, BrokerRequest{Operation: "authorize", ID: t.identity.Subject})
	m, valid := brokerIdentity(t.identity.Subject, reply)
	if err != nil || !valid || m != t.identity || !c.a.sessionAlive(t.claimKey, t.claimID, t.identity) {
		return BrokerReply{}, false
	}
	return reply, true
}

// advance moves a confirmed move one step: it reads the companion's sign-in
// under the transaction's binding and, once the companion holds the
// connection, starts the use socket and cuts the daemon over. The caller has
// set t.busy, so t's fields other than under c.mu are this goroutine's.
func (c *microsoftCLI) advance(parent context.Context, t *cliTx) {
	ctx, cancel := context.WithTimeout(parent, 110*time.Second)
	defer cancel()
	m := t.identity
	before, ok := c.authorize(ctx, t)
	if !ok {
		c.fail(t, "session_ended")
		return
	}
	reply, err := c.call(ctx, m.Username, m.UID, secrets.MicrosoftCall{Operation: "status", Session: txSession(t)})
	if err != nil {
		// A lost read changes nothing; the next read asks again.
		return
	}
	after, ok := c.authorize(ctx, t)
	if !ok {
		c.fail(t, "session_ended")
		return
	}
	if before.Epoch != after.Epoch || before.Generation != after.Generation {
		return
	}
	// Held at the confirmed level: an earlier connection of the same name at
	// another level is not what the person confirmed.
	held := slices.ContainsFunc(reply.Connections, func(v secrets.MicrosoftConnectionView) bool { return v.Name == t.conn && v.Level == t.level })
	s := reply.SignIn
	switch {
	case s != nil && s.Connection == t.conn && s.State == secrets.SignInWaiting && s.ExpiresAt != nil:
		c.mu.Lock()
		t.signIn = &cliSignIn{State: s.State, UserCode: s.UserCode, URI: s.URI, expiresAt: *s.ExpiresAt}
		c.mu.Unlock()
		return
	case s != nil && s.Connection == t.conn && (s.State == secrets.SignInStarting || s.State == secrets.SignInCompleting):
		c.mu.Lock()
		t.signIn = &cliSignIn{State: s.State}
		c.mu.Unlock()
		return
	case s != nil && s.Connection == t.conn && s.State == secrets.SignInFailed:
		c.fail(t, signInReason(s.Reason))
		return
	case held && (s == nil || s.Connection == t.conn && s.State == secrets.SignInDone):
	default:
		// The attempt is gone (cancelled elsewhere, the companion restarted)
		// and the connection is not held.
		c.fail(t, "failed")
		return
	}
	// The cutover's root step, as Settings' activate does it.
	if _, ok := c.authorize(ctx, t); !ok {
		c.fail(t, "session_ended")
		return
	}
	started, err := c.a.broker.Exchange(ctx, BrokerRequest{Operation: "companion_use", ID: m.Subject})
	if sm, valid := brokerIdentity(m.Subject, started); err != nil || !valid || sm != m {
		c.a.log.Warn("microsoft_cli", "outcome", "failed", "reason", "use_unavailable", "operation", t.op, "user", m.Username)
		c.fail(t, "activate")
		return
	}
	if _, ok := c.authorize(ctx, t); !ok {
		c.fail(t, "session_ended")
		return
	}
	kept, err := c.hold(ctx, m, "hold", t.conn)
	switch {
	case err == nil:
		c.mu.Lock()
		t.kept = kept
		c.finishLocked(t, txDone, "")
		c.mu.Unlock()
		c.a.log.Info("microsoft_cli", "outcome", "done", "operation", t.op, "user", m.Username)
	case errors.Is(err, errHoldRefused), errors.Is(err, errHoldMissing):
		c.fail(t, "not_held")
	default:
		c.fail(t, "uncertain")
	}
}

func (c *microsoftCLI) fail(t *cliTx, reason string) {
	c.mu.Lock()
	if t.state == txRunning && !c.a.now().Before(t.expires) {
		reason = "expired"
	}
	c.finishLocked(t, txFailed, reason)
	c.mu.Unlock()
	c.a.log.Warn("microsoft_cli", "outcome", "failed", "reason", reason, "operation", t.op, "user", t.identity.Username)
}

// signInReason keeps the companion's closed vocabulary.
func signInReason(r string) string {
	switch r {
	case secrets.ReasonDeclined, secrets.ReasonExpired, secrets.ReasonConsentRequired, secrets.ReasonAccountMismatch, secrets.ReasonNothingGranted, secrets.ReasonApplication:
		return r
	}
	return "failed"
}

// normalCode accepts the code as shown or without its separator.
func normalCode(s string) (string, bool) {
	s = strings.ReplaceAll(s, "-", "")
	if len(s) != 8 {
		return "", false
	}
	for i := 0; i < len(s); i++ {
		if !strings.ContainsRune(cliCodeAlphabet, rune(s[i])) {
			return "", false
		}
	}
	return s, true
}

// settings is the person's side: claim a code, then confirm or deny exactly
// the operation it showed. Only an admitted Settings session with app Origin
// and CSRF reaches here, and the companion is that session's own.
func (c *microsoftCLI) settings(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	var body struct {
		Action     string `json:"action"`
		Code       string `json:"code"`
		Operation  string `json:"operation"`
		Connection string `json:"connection"`
		Level      string `json:"level"`
	}
	if !c.cliShape(w, r, microsoftCLIConfirmPath) {
		return
	}
	s, ok := c.a.authenticated(r)
	if !ok {
		safe(w, http.StatusUnauthorized, "authentication_required")
		return
	}
	if code := c.a.authorizeWrite(r, s); code != "" {
		safe(w, http.StatusForbidden, code)
		return
	}
	if !cliDecode(w, r, 2<<10, &body) {
		return
	}
	code, ok := normalCode(body.Code)
	if !ok || (body.Action != "claim" && body.Action != "confirm" && body.Action != "deny") || body.Action == "claim" && (body.Operation != "" || body.Connection != "" || body.Level != "") {
		safe(w, http.StatusBadRequest, "invalid_request")
		return
	}
	cookie, _ := r.Cookie(cookieName)
	c.decide(w, r, s, c.a.cookieKey(cookie.Value), code, body.Action, body.Operation, body.Connection, body.Level)
}

func (c *microsoftCLI) decide(w http.ResponseWriter, r *http.Request, s session, cookieKey, code, action, op, conn, level string) {
	c.mu.Lock()
	now := c.a.now()
	c.sweepLocked(now)
	var t *cliTx
	for _, v := range c.txs {
		if subtle.ConstantTimeCompare([]byte(v.code), []byte(code)) == 1 {
			t = v
		}
	}
	mine := t != nil && t.state == txClaimed && t.claimID == s.id && t.identity == s.identity
	if action == "claim" {
		miss := c.misses[s.identity.Subject]
		if miss.count >= cliMissLimit {
			c.mu.Unlock()
			safe(w, http.StatusTooManyRequests, "too_many_attempts")
			return
		}
		if t == nil || !(t.state == txUnconfirmed || mine) {
			if miss.count == 0 {
				miss.since = now
			}
			miss.count++
			c.misses[s.identity.Subject] = miss
			c.mu.Unlock()
			safe(w, http.StatusNotFound, "not_found")
			return
		}
		t.state, t.claimKey, t.claimID, t.identity = txClaimed, cookieKey, s.id, s.identity
		out := map[string]any{"schema_version": 1, "operation": t.op, "expires_in": secondsLeft(now, t.expires)}
		if t.conn != "" {
			out["connection"] = t.conn
		}
		if t.level != "" {
			out["level"] = t.level
		}
		c.mu.Unlock()
		c.a.log.Info("microsoft_cli", "outcome", "claimed", "operation", t.op, "user", s.identity.Username)
		writeJSON(w, out)
		return
	}
	if !mine {
		c.mu.Unlock()
		safe(w, http.StatusNotFound, "not_found")
		return
	}
	if action == "deny" {
		c.finishLocked(t, txDenied, "")
		c.mu.Unlock()
		c.a.log.Info("microsoft_cli", "outcome", "denied", "operation", t.op, "user", s.identity.Username)
		writeJSON(w, map[string]any{"schema_version": 1, "outcome": "denied"})
		return
	}
	if op != t.op || conn != t.conn || level != t.level {
		// What the person confirmed is not what would run: nothing runs,
		// and the CLI has to ask again.
		c.finishLocked(t, txFailed, "mismatch")
		c.mu.Unlock()
		writeJSON(w, map[string]any{"schema_version": 1, "outcome": "failed", "reason": "mismatch"})
		return
	}
	// Confirmed: from here the transaction runs at most once, and a key it
	// carries leaves the table now.
	t.state, t.busy = txRunning, true
	key := t.searchKey
	t.searchKey = ""
	if t.op == "move" {
		t.expires = now.Add(cliTxRunning)
		// Expiry ends the sign-in even if the CLI never reads again.
		time.AfterFunc(cliTxRunning+time.Second, func() {
			c.mu.Lock()
			c.sweepLocked(c.a.now())
			c.mu.Unlock()
		})
	}
	c.mu.Unlock()
	reason := c.execute(r.Context(), t, key)
	c.mu.Lock()
	t.busy = false
	switch {
	case reason != "":
		c.finishLocked(t, txFailed, reason)
	case t.op != "move":
		c.finishLocked(t, txDone, "")
	case t.state != txRunning:
		// Cancelled while the sign-in started.
		c.endSignIn(t)
	}
	c.mu.Unlock()
	if reason != "" {
		c.a.log.Warn("microsoft_cli", "outcome", "failed", "reason", reason, "operation", t.op, "user", s.identity.Username)
		writeJSON(w, map[string]any{"schema_version": 1, "outcome": "failed", "reason": reason})
		return
	}
	c.a.log.Info("microsoft_cli", "outcome", "confirmed", "operation", t.op, "user", s.identity.Username)
	writeJSON(w, map[string]any{"schema_version": 1, "outcome": "confirmed"})
}

// execute runs a confirmed operation once: status and disconnect to their
// end, a move to its started sign-in. It returns a failure reason or "".
func (c *microsoftCLI) execute(parent context.Context, t *cliTx, key string) string {
	select {
	case c.slots <- struct{}{}:
		defer func() { <-c.slots }()
	default:
		return "busy"
	}
	ctx, cancel := context.WithTimeout(parent, 30*time.Second)
	defer cancel()
	m := t.identity
	if strings.HasPrefix(t.op, "web-search-") {
		defer c.a.protectedLock(m.Username)()
	}
	before, ok := c.authorize(ctx, t)
	if !ok {
		return "session_ended"
	}
	if op, web := strings.CutPrefix(t.op, "web-search-"); web {
		state, code := c.a.protectedSearch(ctx, m, op, key)
		if code != "" {
			return code
		}
		after, ok := c.authorize(ctx, t)
		if !ok {
			return "session_ended"
		}
		if before.Epoch != after.Epoch || before.Generation != after.Generation {
			return "uncertain"
		}
		c.mu.Lock()
		t.protected = state
		c.mu.Unlock()
		return ""
	}
	call := secrets.MicrosoftCall{Operation: "status", Session: txSession(t)}
	switch t.op {
	case "disconnect":
		call.Operation, call.Connection = "disconnect", t.conn
	case "move":
		call.Operation, call.Connection, call.Level = "signin", t.conn, t.level
		c.mu.Lock()
		running := t.state == txRunning
		t.started = running
		c.mu.Unlock()
		if !running {
			return "cancelled"
		}
	}
	reply, err := c.call(ctx, m.Username, m.UID, call)
	if t.op == "move" {
		// Whatever happened meanwhile (a cancel may have ended an attempt
		// that did not exist yet), a sign-in may exist now and is ended
		// with the transaction.
		c.mu.Lock()
		t.started = true
		c.mu.Unlock()
	}
	if errors.Is(err, secrets.ErrMicrosoftRefused) {
		return "refused"
	}
	if err != nil {
		return "companion_unavailable"
	}
	after, ok := c.authorize(ctx, t)
	if !ok {
		return "session_ended"
	}
	if before.Epoch != after.Epoch || before.Generation != after.Generation {
		return "uncertain"
	}
	switch t.op {
	case "status":
		c.mu.Lock()
		t.connections = reply.Connections
		c.mu.Unlock()
	case "disconnect":
		// The companion no longer holds it; the daemon's entries that
		// reached it go too. Entries already gone are no failure.
		if _, err := c.hold(ctx, m, "unhold", t.conn); err != nil && !errors.Is(err, errHoldMissing) {
			return "uncertain"
		}
	case "move":
		s := reply.SignIn
		switch {
		case s == nil || s.Connection != t.conn:
			return "failed"
		case s.State == secrets.SignInBusy:
			return "busy"
		case s.State == secrets.SignInFailed:
			return signInReason(s.Reason)
		case s.State == secrets.SignInWaiting && s.ExpiresAt != nil:
			c.mu.Lock()
			t.signIn = &cliSignIn{State: s.State, UserCode: s.UserCode, URI: s.URI, expiresAt: *s.ExpiresAt}
			c.mu.Unlock()
		}
	}
	return ""
}

// daemonHold asks the person's daemon to hold or unhold one connection, as
// Settings does after the companion's step.
func (a *Auth) daemonHold(ctx context.Context, m Identity, action, name string) ([]string, error) {
	i := strings.LastIndexByte(name, '~')
	if i <= 0 {
		return nil, errHoldRefused
	}
	body, _ := json.Marshal(map[string]string{"action": action, "provider": "microsoft", "address": name[:i], "tenant_id": name[i+1:]})
	status, reply, err := a.daemonSend(ctx, m, http.MethodPost, "/api/v1/integrations/accounts", body)
	if err != nil {
		return nil, err
	}
	if status >= 400 && status < 500 {
		var e struct {
			Error struct {
				Code string `json:"code"`
			} `json:"error"`
		}
		if json.Unmarshal(reply, &e) == nil && e.Error.Code == "account_missing" {
			return nil, errHoldMissing
		}
		return nil, errHoldRefused
	}
	if status != http.StatusOK {
		return nil, errors.New("daemon unavailable")
	}
	var change struct {
		Kept []string `json:"kept_directories"`
	}
	if json.Unmarshal(reply, &change) != nil || len(change.Kept) > 64 {
		return nil, errors.New("daemon reply unreadable")
	}
	return change.Kept, nil
}

// sessionAlive says whether the session stored under key is still the one
// with id and identity, admitted and unexpired. It renews nothing.
func (a *Auth) sessionAlive(key, id string, m Identity) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.sessionStoreHealthy() && a.sessionFile != "" {
		return false
	}
	s, ok := a.sessions[key]
	if !ok || s.id != id || s.identity != m || a.deniedLocked(m.Subject) || !a.sessionHonouredLocked(s) {
		return false
	}
	now := a.now()
	return now.Before(s.idle) && now.Before(s.absolute)
}

// Package slackgrant implements a person's in-memory Slack user grant lifecycle.
// It does not authenticate the caller, assign registrations, or provide access
// to the stored token. There is deliberately no runtime wiring.
package slackgrant

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
)

// Outcome is safe to return to a caller. It contains neither upstream text
// nor credentials. A failed operation does not describe an earlier grant;
// use Status to check an existing connection after a failed reconnect.
type Outcome string

const (
	Pending            Outcome = "pending"
	Connected          Outcome = "connected"
	Disconnected       Outcome = "disconnected"
	NotConfigured      Outcome = "not_configured"
	InvalidAttempt     Outcome = "invalid_attempt"
	DisconnectRequired Outcome = "disconnect_required"
	Refused            Outcome = "refused"
	Incomplete         Outcome = "incomplete"
	Revoked            Outcome = "revoked"
	Expired            Outcome = "expired"
	Retryable          Outcome = "retryable"
)

// Binding identifies a workspace choice under a live browser session. The
// caller must derive Person and Session from authenticated server state, not
// from browser input, and keep the session authorized for the operation.
type Binding struct {
	Person, Session, Workspace string
}

const stateLifetime = 5 * time.Minute

type attempt struct {
	session, state string
	until          time.Time
}

type workspace struct {
	app integrationapps.SlackApp
	// All mutable fields are protected by Manager.mu. A busy workspace has
	// one operation in flight, so probes, exchange and revoke cannot race.
	pending       attempt
	busy          bool
	disconnecting bool
	userID        string
	token         string
}

// Manager owns only the injected registrations for one person. Use New to
// construct it and do not copy it. Nothing here persists across restarts.
type Manager struct {
	person string
	client *http.Client
	now    func() time.Time
	mu     sync.Mutex
	apps   map[string]*workspace
}

func (*Manager) String() string   { return "Slack grant manager" }
func (*Manager) GoString() string { return "Slack grant manager" }

// New takes registrations validated by ReadSlackApps and a trusted transport.
// The transport handles sensitive requests and must not redirect or log them.
// Requiring injection keeps the synthetic slice from choosing a production
// transport or silently opening a network connection.
func New(person string, apps []integrationapps.SlackApp, transport http.RoundTripper) (*Manager, error) {
	invalid := errors.New("invalid Slack grant configuration")
	if person == "" || transport == nil || len(apps) > integrationapps.MaxSlackApps {
		return nil, invalid
	}
	m := &Manager{person: person, now: time.Now, apps: make(map[string]*workspace),
		client: &http.Client{Transport: transport, Timeout: 10 * time.Second,
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
	clients := make(map[string]bool, len(apps))
	for _, app := range apps {
		if !app.Valid() || clients[app.ClientID] || m.apps[app.WorkspaceID] != nil {
			return nil, invalid
		}
		clients[app.ClientID] = true
		m.apps[app.WorkspaceID] = &workspace{app: app}
	}
	return m, nil
}

func (m *Manager) lookup(b Binding) (*workspace, Outcome) {
	if b.Person != m.person || b.Session == "" {
		return nil, InvalidAttempt
	}
	w := m.apps[b.Workspace]
	if w == nil {
		return nil, NotConfigured
	}
	return w, ""
}

// Begin starts or supersedes the pending attempt for this workspace. The
// returned authorization URL contains state: send it to the initiating
// session, not to logs. Existing grants are unaffected until verification.
func (m *Manager) Begin(b Binding) (string, Outcome) {
	w, out := m.lookup(b)
	if w == nil {
		return "", out
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if w.busy || w.disconnecting {
		return "", Retryable
	}
	var entropy [32]byte
	if _, err := rand.Read(entropy[:]); err != nil {
		return "", Retryable
	}
	state := base64.RawURLEncoding.EncodeToString(entropy[:])
	w.pending = attempt{b.Session, state, m.now().Add(stateLifetime)}
	query := url.Values{
		"client_id": {w.app.ClientID}, "redirect_uri": {w.app.RedirectURI},
		"team": {w.app.WorkspaceID}, "state": {state},
		"user_scope": {strings.Join(integrationapps.SlackReadScopes(), ",")},
	}
	return slackOrigin + "/oauth/v2/authorize?" + query.Encode(), Pending
}

// Complete accepts a pasted HTTPS callback. After an exact, bound callback
// claims state, even a denial or uncertain exchange consumes it. Start a new
// authorization rather than resubmitting its code.
func (m *Manager) Complete(ctx context.Context, b Binding, callback string) Outcome {
	w, out := m.lookup(b)
	if w == nil {
		return out
	}
	state, code, denial, valid := callbackValues(w.app.RedirectURI, callback)
	if !valid {
		return InvalidAttempt
	}
	m.mu.Lock()
	p := w.pending
	if p.state == "" || p.session != b.Session || !m.now().Before(p.until) ||
		subtle.ConstantTimeCompare([]byte(state), []byte(p.state)) != 1 {
		m.mu.Unlock()
		return InvalidAttempt
	}
	if w.busy || w.disconnecting {
		m.mu.Unlock()
		return Retryable
	}
	w.pending = attempt{}
	if denial != "" {
		m.mu.Unlock()
		if denial == "server_error" || denial == "temporarily_unavailable" {
			return Retryable
		}
		return Refused
	}
	w.busy = true
	pinnedUser, previousToken := w.userID, w.token
	m.mu.Unlock()
	defer m.release(w)

	user, token, out := m.exchange(ctx, w.app, code)
	if out != Connected {
		return out
	}
	if pinnedUser != "" && pinnedUser != user {
		return Refused
	}
	if out = m.probe(ctx, b.Workspace, user, token); out != Connected {
		return out
	}
	if previousToken != "" && previousToken != token {
		// Reconnect must not forget a different credential that can still
		// require revocation. Nor should a reconnect silently revoke it.
		switch m.probe(ctx, b.Workspace, pinnedUser, previousToken) {
		case Revoked, Expired:
			// The previous credential is already invalid.
		case Retryable:
			return Retryable
		default:
			return DisconnectRequired
		}
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if ctx.Err() != nil {
		return Retryable
	}
	w.userID, w.token = user, token
	return Connected
}

// Status probes the current token rather than assuming stored means usable.
func (m *Manager) Status(ctx context.Context, b Binding) Outcome {
	w, out := m.lookup(b)
	if w == nil {
		return out
	}
	m.mu.Lock()
	if w.busy || w.disconnecting {
		m.mu.Unlock()
		return Retryable
	}
	if w.token == "" {
		m.mu.Unlock()
		return Disconnected
	}
	w.busy = true
	user, token := w.userID, w.token
	m.mu.Unlock()
	defer m.release(w)
	return m.probe(ctx, b.Workspace, user, token)
}

// Disconnect cancels pending authorization and forgets the token only after
// remote revocation is confirmed. An uncertain revoke blocks reconnection
// until retried so a new grant cannot overwrite a token still needing revoke.
func (m *Manager) Disconnect(ctx context.Context, b Binding) Outcome {
	w, out := m.lookup(b)
	if w == nil {
		return out
	}
	m.mu.Lock()
	if w.busy {
		m.mu.Unlock()
		return Retryable
	}
	w.pending = attempt{}
	if w.token == "" {
		m.mu.Unlock()
		return Disconnected
	}
	w.busy, w.disconnecting = true, true
	token := w.token
	m.mu.Unlock()
	defer m.release(w)
	if !m.revoke(ctx, token) {
		return Retryable
	}
	m.mu.Lock()
	// Keep the identity pin for this manager's lifetime, even across a
	// disconnect. Disconnect forgets the credential, not who was bound.
	w.token, w.disconnecting = "", false
	m.mu.Unlock()
	return Disconnected
}

func (m *Manager) release(w *workspace) {
	m.mu.Lock()
	w.busy = false
	m.mu.Unlock()
}

func callbackValues(redirect, pasted string) (state, code, denial string, valid bool) {
	// Compare the raw callback base so aliases (case, percent escapes,
	// default ports, dot segments, trailing slashes) cannot match.
	base, raw, hasQuery := strings.Cut(pasted, "?")
	if len(pasted) > 8192 || !hasQuery || base != redirect || strings.Contains(pasted, "#") || !visibleASCII(pasted) {
		return "", "", "", false
	}
	q, err := url.ParseQuery(raw)
	if err != nil || len(q["state"]) != 1 || !visibleASCII(q.Get("state")) {
		return "", "", "", false
	}
	switch {
	case len(q["code"]) == 1 && len(q["error"]) == 0 && visibleASCII(q.Get("code")):
		return q.Get("state"), q.Get("code"), "", true
	case len(q["error"]) == 1 && len(q["code"]) == 0 && visibleASCII(q.Get("error")):
		return q.Get("state"), "", q.Get("error"), true
	default:
		return "", "", "", false
	}
}

func visibleASCII(s string) bool {
	if s == "" {
		return false
	}
	for i := range len(s) {
		if s[i] < '!' || s[i] > '~' {
			return false
		}
	}
	return true
}

//go:build linux

package secrets

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
)

// A Microsoft sign-in into the companion (ADR 0042): the device-code flow,
// run by the companion under its own UID. The browser sees the user code
// and Microsoft's verification address, and the gateway the connection's
// name, level and a closed state; the tokens go from Microsoft's answer
// straight into the native MSAL cache through the installed adapter's
// stdin, inside the companion's state. Never a legacy token, cache or key
// of the person's: every connection here begins with a fresh sign-in.
//
// One sign-in runs at a time. It belongs to the Settings session that began
// it: only that session sees its code or cancels it, and a session's end
// cancels it.

// Sign-in states and reasons on the control wire.
const (
	SignInStarting   = "starting"   // Microsoft is asked for a code
	SignInWaiting    = "waiting"    // the person enters the code at Microsoft
	SignInCompleting = "completing" // Microsoft answered; the cache is being written
	SignInDone       = "done"
	SignInFailed     = "failed"
	SignInBusy       = "busy" // another session's sign-in runs
)

// Why a sign-in failed. Nothing from Microsoft's own error text crosses.
const (
	ReasonDeclined        = "declined"
	ReasonExpired         = "expired"
	ReasonConsentRequired = "consent_required"
	ReasonAccountMismatch = "account_mismatch"
	ReasonNothingGranted  = "nothing_granted"
	ReasonApplication     = "application_missing"
	ReasonFailed          = "failed"
)

// Endpoints; tests point them at a synthetic Entra.
var (
	microsoftLoginBase = "https://login.microsoftonline.com/"
	microsoftGraphMe   = "https://graph.microsoft.com/v1.0/me?$select=id,mail,userPrincipalName"
	microsoftTransport http.RoundTripper
)

// microsoftRequest asks for exactly what the tenant consented to the
// application, as the daemon's sign-in does.
const microsoftRequest = "openid profile offline_access https://graph.microsoft.com/.default"

var (
	microsoftVerification = map[string]bool{"https://microsoft.com/devicelogin": true, "https://login.microsoftonline.com/common/oauth2/deviceauth": true, "https://login.microsoft.com/device": true}
	microsoftUserCode     = regexp.MustCompile(`^[A-Z0-9-]{4,32}$`)
	microsoftObjectID     = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)
)

// msSignIn is the one sign-in in progress or last finished.
type msSignIn struct {
	ctx                  context.Context // the attempt's lifetime
	session, name, level string
	state, reason        string
	code, uri            string
	expires              time.Time
	cancel               context.CancelFunc
}

func (s *msSignIn) active() bool {
	return s.state == SignInStarting || s.state == SignInWaiting || s.state == SignInCompleting
}

// MicrosoftSignInView is a sign-in as one session is shown it.
type MicrosoftSignInView struct {
	State      string     `json:"state"`
	Connection string     `json:"connection,omitempty"`
	Level      string     `json:"level,omitempty"`
	Reason     string     `json:"reason,omitempty"`
	UserCode   string     `json:"user_code,omitempty"`
	URI        string     `json:"verification_uri,omitempty"`
	ExpiresAt  *time.Time `json:"expires_at,omitempty"`
}

// Connection states on the control wire.
const (
	ConnectionReady       = "ready"
	ConnectionUnavailable = "unavailable" // its operator application or native tool is gone
	// ConnectionSignInRequired is a connection whose token rotation is
	// uncertain (microsoft_store_linux.go): only a fresh sign-in uses it
	// again.
	ConnectionSignInRequired = "signin_required"
)

// MicrosoftConnectionView is one held connection: its name, level, and
// whether it can run now.
type MicrosoftConnectionView struct {
	Name  string `json:"name"`
	Level string `json:"level"`
	State string `json:"state"`
}

func (m *Microsoft) httpClient() *http.Client {
	t := microsoftTransport
	if t == nil {
		t = &http.Transport{Proxy: nil, TLSHandshakeTimeout: 10 * time.Second, ResponseHeaderTimeout: 20 * time.Second, DisableKeepAlives: true}
	}
	return &http.Client{Transport: t, Timeout: 30 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}

// post sends one form or bearer request and decodes a bounded JSON answer.
// Microsoft's token errors arrive as 400 with a JSON body, so any status
// with a decodable body is returned for the caller to read.
func (m *Microsoft) call(ctx context.Context, endpoint string, form url.Values, bearer string, out any) error {
	var body io.Reader
	method := http.MethodGet
	if form != nil {
		method, body = http.MethodPost, strings.NewReader(form.Encode())
	}
	req, err := http.NewRequestWithContext(ctx, method, endpoint, body)
	if err != nil {
		return ErrRefused
	}
	if form != nil {
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	}
	if bearer != "" {
		req.Header.Set("Authorization", "Bearer "+bearer)
	}
	resp, err := m.httpClient().Do(req)
	if err != nil {
		return ErrRefused
	}
	defer resp.Body.Close()
	b, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil || json.Unmarshal(b, out) != nil {
		return ErrRefused
	}
	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusBadRequest {
		return ErrRefused
	}
	return nil
}

// BeginSignIn starts a sign-in of the named connection at level for
// session. The attempt is reserved before Microsoft is asked, so another
// session's start is refused and a cancel, session end or disconnect that
// arrives while Microsoft answers ends it. A session's own earlier attempt
// is replaced unless its cache is being written.
func (m *Microsoft) BeginSignIn(ctx context.Context, session, name, level string) error {
	_, tenant, ok := splitMicrosoftName(name)
	if !ok || !validMicrosoftLevel(level) || !validSession(session) || m.store == nil {
		return ErrRefused
	}
	m.mu.Lock()
	if cur := m.signin; cur != nil && cur.active() && (cur.session != session || cur.state == SignInCompleting) {
		m.mu.Unlock()
		return ErrRefused
	}
	if cur := m.signin; cur != nil && cur.cancel != nil {
		cur.cancel()
	}
	// The attempt's lifetime ends with its cancel, the session's end or the
	// companion's; the code's own deadline bounds only the polling.
	actx, acancel := context.WithCancel(m.ctx)
	s := &msSignIn{session: session, name: name, level: level, state: SignInStarting, ctx: actx, cancel: acancel}
	m.signin = s
	m.mu.Unlock()

	// fail records why the attempt ended, if it is still the current one.
	fail := func(reason string) error {
		acancel()
		m.mu.Lock()
		if m.signin == s {
			s.state, s.reason, s.cancel = SignInFailed, reason, nil
		}
		m.mu.Unlock()
		return nil
	}
	op, ok := loadOperator()
	if !ok {
		return fail(ReasonApplication)
	}
	app, ok := op.Cell(tenant, level)
	if !ok {
		return fail(ReasonApplication)
	}
	if _, ok := operatorTool(op, "microsoft-native"); !ok {
		return fail(ReasonApplication)
	}
	if _, ok := operatorTool(op, "ms-365-mcp-server"); !ok {
		return fail(ReasonApplication)
	}
	var d struct {
		DeviceCode string `json:"device_code"`
		UserCode   string `json:"user_code"`
		URI        string `json:"verification_uri"`
		Expires    int    `json:"expires_in"`
		Interval   int    `json:"interval"`
		Error      string `json:"error"`
	}
	rctx, cancel := context.WithTimeout(actx, 20*time.Second)
	stop := context.AfterFunc(ctx, cancel)
	err := m.call(rctx, microsoftAuthority(app)+"devicecode", url.Values{"client_id": {app.ClientID}, "scope": {microsoftRequest}}, "", &d)
	stop()
	cancel()
	if err != nil || d.Error != "" {
		return fail(tokenReason(d.Error))
	}
	if d.DeviceCode == "" || len(d.DeviceCode) > 4096 || d.Expires < 1 || d.Expires > 900 || !microsoftUserCode.MatchString(d.UserCode) || !microsoftVerification[d.URI] {
		return fail(ReasonFailed)
	}
	interval := time.Duration(d.Interval) * time.Second
	if interval < time.Second || interval > time.Minute {
		interval = 5 * time.Second
	}
	if microsoftPollFloor > 0 && interval > microsoftPollFloor {
		interval = microsoftPollFloor
	}
	expires := time.Now().Add(time.Duration(d.Expires) * time.Second)
	m.mu.Lock()
	if m.signin != s || actx.Err() != nil {
		// Cancelled, ended or replaced while Microsoft answered.
		m.mu.Unlock()
		acancel()
		return nil
	}
	s.state, s.code, s.uri, s.expires = SignInWaiting, d.UserCode, d.URI, expires
	m.mu.Unlock()
	m.wg.Add(1)
	go func() {
		defer m.wg.Done()
		defer acancel()
		reason := m.complete(s, app, d.DeviceCode, interval)
		m.mu.Lock()
		defer m.mu.Unlock()
		if m.signin != s {
			return
		}
		s.code, s.uri, s.cancel = "", "", nil
		if reason == "" {
			s.state = SignInDone
		} else {
			s.state, s.reason = SignInFailed, reason
		}
	}()
	return nil
}

// microsoftPollFloor shortens the polling interval in tests.
var microsoftPollFloor time.Duration

func microsoftAuthority(app integrationapps.MicrosoftRegistration) string {
	return microsoftLoginBase + app.TenantID + "/oauth2/v2.0/"
}

// tokenReason maps Microsoft's error code to the closed vocabulary.
func tokenReason(code string) string {
	switch code {
	case "authorization_declined", "access_denied":
		return ReasonDeclined
	case "expired_token", "code_expired":
		return ReasonExpired
	case "consent_required", "interaction_required", "invalid_client", "unauthorized_client":
		return ReasonConsentRequired
	}
	return ReasonFailed
}

// complete polls until Microsoft answers, then writes the connection. It
// returns "" on success or the reason it failed.
func (m *Microsoft) complete(s *msSignIn, app integrationapps.MicrosoftRegistration, device string, interval time.Duration) string {
	ctx, cancel := context.WithDeadline(s.ctx, s.expires)
	defer cancel()
	var token struct {
		Access  string `json:"access_token"`
		Refresh string `json:"refresh_token"`
		Expires int    `json:"expires_in"`
		Scope   string `json:"scope"`
		Error   string `json:"error"`
	}
	for {
		select {
		case <-ctx.Done():
			if s.ctx.Err() == nil {
				return ReasonExpired
			}
			return ReasonDeclined
		case <-time.After(interval):
		}
		token.Error = ""
		if m.call(ctx, microsoftAuthority(app)+"token", url.Values{"client_id": {app.ClientID}, "grant_type": {"urn:ietf:params:oauth:grant-type:device_code"}, "device_code": {device}}, "", &token) != nil {
			if ctx.Err() != nil {
				continue
			}
			return ReasonFailed
		}
		switch token.Error {
		case "":
		case "authorization_pending":
			continue
		case "slow_down":
			interval += 5 * time.Second
			continue
		default:
			return tokenReason(token.Error)
		}
		break
	}
	if token.Access == "" || token.Refresh == "" || token.Expires <= 0 || token.Expires > 86400 {
		return ReasonFailed
	}
	m.mu.Lock()
	if m.signin != s || s.ctx.Err() != nil {
		m.mu.Unlock()
		return ReasonDeclined
	}
	s.state, s.code, s.uri = SignInCompleting, "", ""
	m.mu.Unlock()
	granted := integrationapps.MicrosoftGranted(strings.Fields(token.Scope))
	if !granted["User.Read"] {
		return ReasonFailed
	}
	allowed := integrationapps.MicrosoftAllowed(granted)
	if allowed == "User.Read" {
		return ReasonNothingGranted
	}
	// Writing the cache outlives the code's deadline but not the attempt:
	// a cancel, the session's end or the companion stopping ends it.
	wctx, wcancel := context.WithTimeout(s.ctx, 2*time.Minute)
	defer wcancel()
	var me struct {
		ID   string `json:"id"`
		Mail string `json:"mail"`
		UPN  string `json:"userPrincipalName"`
	}
	if m.call(wctx, microsoftGraphMe, nil, token.Access, &me) != nil || !microsoftObjectID.MatchString(me.ID) {
		return ReasonFailed
	}
	address, tenant, _ := splitMicrosoftName(s.name)
	got := strings.ToLower(me.UPN)
	if !validMicrosoftAddress(got) {
		got = strings.ToLower(me.Mail)
	}
	if got != address {
		return ReasonAccountMismatch
	}
	return m.seed(wctx, s, app, tenant, address, me.ID, token.Refresh, allowed)
}

// seed imports the grant into a fresh native cache through the installed
// adapter, checks who the cache holds, and publishes it as the connection.
func (m *Microsoft) seed(ctx context.Context, s *msSignIn, app integrationapps.MicrosoftRegistration, tenant, address, object, refresh, allowed string) string {
	op, ok := loadOperator()
	if !ok {
		return ReasonApplication
	}
	adapter, ok1 := operatorTool(op, "microsoft-native")
	server, ok2 := operatorTool(op, "ms-365-mcp-server")
	if !ok1 || !ok2 {
		return ReasonApplication
	}
	stage, err := m.store.stage()
	if err != nil {
		return ReasonFailed
	}
	published := false
	defer func() {
		if !published {
			_ = os.RemoveAll(stage)
		}
	}()
	env := microsoftNativeEnv(stage, app.ClientID, app.TenantID)
	payload, _ := json.Marshal(map[string]string{"client_id": app.ClientID, "tenant_id": app.TenantID, "refresh_token": refresh})
	out, err := runNative(ctx, adapter, nil, append(env, "MS365_MCP_EXPECTED_USERNAME="+address), stage, payload)
	var result struct {
		Success bool   `json:"success"`
		Reason  string `json:"reason"`
		Account struct {
			TenantID       string `json:"tenant_id"`
			LocalAccountID string `json:"local_account_id"`
			HomeAccountID  string `json:"home_account_id"`
		} `json:"account"`
	}
	if json.Unmarshal(out, &result) != nil {
		return ReasonFailed
	}
	if result.Reason == "account_mismatch" {
		return ReasonAccountMismatch
	}
	home := result.Account.HomeAccountID
	if err != nil || !result.Success {
		return ReasonFailed
	}
	if !strings.EqualFold(result.Account.TenantID, tenant) || !strings.EqualFold(result.Account.LocalAccountID, object) || !microsoftHome.MatchString(home) {
		return ReasonAccountMismatch
	}
	out, err = runNative(ctx, server, append(microsoftNativeArgs(allowed), "--list-accounts"), append(env, "MS365_MCP_EXPECTED_HOME_ACCOUNT_ID="+home), stage, nil)
	var accounts struct {
		Accounts []struct {
			ID string `json:"id"`
		} `json:"accounts"`
	}
	if err != nil || json.Unmarshal(out, &accounts) != nil || len(accounts.Accounts) != 1 || accounts.Accounts[0].ID != home {
		return ReasonAccountMismatch
	}
	conn := microsoftConnection{Version: 1, Name: s.name, Level: s.level, ClientID: app.ClientID, TenantID: app.TenantID, Allowed: allowed, Home: home, Generation: randomHex(), SignedIn: time.Now().UTC()}
	b, _ := json.Marshal(conn)
	if writePrivate(filepath.Join(stage, microsoftConnFile), b) != nil {
		return ReasonFailed
	}
	if err := syncTree(stage); err != nil {
		return ReasonFailed
	}
	cancelled := false
	err = m.replace(ctx, s.name, func() error {
		// Ownership and publication are one step against CancelSignIn, so a
		// cancel that wins this lock publishes nothing.
		m.mu.Lock()
		defer m.mu.Unlock()
		if m.signin != s || s.ctx.Err() != nil {
			cancelled = true
			return ErrRefused
		}
		return m.store.publish(stage, s.name)
	})
	switch {
	case cancelled:
		return ReasonDeclined
	case errors.Is(err, errPublishUncertain):
		// The rename happened; whether it survives a crash is unknown.
		published = true
		return ReasonFailed
	case err != nil:
		return ReasonFailed
	}
	published = true
	return ""
}

// replace changes a connection's state with the slot drained and its child
// reaped, and with every call pending under the connection fenced, so no
// approval shown under the old state can run under the new.
func (m *Microsoft) replace(ctx context.Context, name string, change func() error) error {
	m.change.Lock()
	defer m.change.Unlock()
	if m.holding {
		// The slot serves the use socket: wait until its scheduler runs,
		// then drain. Calls of this connection are failed, not drained, so
		// a long call cannot hold a disconnect or replacement off.
		select {
		case <-m.slot.Serving():
		case <-ctx.Done():
			return ErrRefused
		}
		m.slot.Release(name)
		resume, err := m.slot.Pause(ctx)
		if err != nil {
			return ErrRefused
		}
		defer resume()
	}
	// Without a use socket the slot never serves and no child can run.
	m.ledger.Fence(name)
	return change()
}

// runNative runs an installed native program once as the companion, with
// exactly env and dir, the payload on stdin and its output bounded. Its
// process group is killed when it ends or ctx does.
func runNative(ctx context.Context, path string, args, env []string, dir string, stdin []byte) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, path, args...)
	cmd.Env, cmd.Dir = env, dir
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	cmd.Cancel = func() error { return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL) }
	cmd.WaitDelay = 5 * time.Second
	if stdin != nil {
		cmd.Stdin = bytes.NewReader(stdin)
	}
	out := limitedBuffer{limit: 1 << 20}
	cmd.Stdout = &out
	err := cmd.Run()
	if cmd.Process != nil {
		_ = syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
	}
	if out.over {
		return nil, ErrRefused
	}
	return out.Bytes(), err
}

// CancelSignIn ends session's sign-in in whatever state; one that has
// already published its connection leaves it held. Another session's
// attempt is left alone.
func (m *Microsoft) CancelSignIn(session string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if s := m.signin; s != nil && s.session == session {
		if s.cancel != nil {
			s.cancel()
		}
		m.signin = nil
	}
}

// Disconnect fences and removes a held connection: its pending calls end
// unmade, its child is stopped, and its cache and key are deleted. A
// sign-in of the same connection is cancelled first. Revoking the grant at
// Microsoft is separate and not undone by this.
func (m *Microsoft) Disconnect(ctx context.Context, name string) error {
	if _, _, ok := splitMicrosoftName(name); !ok || m.store == nil {
		return ErrRefused
	}
	m.mu.Lock()
	if s := m.signin; s != nil && s.name == name {
		// An attempt of this connection, wherever it is, publishes nothing
		// now (seed checks under the same lock).
		if s.cancel != nil {
			s.cancel()
		}
		m.signin = nil
	}
	m.mu.Unlock()
	return m.replace(ctx, name, func() error { return m.store.remove(name) })
}

// View is what session is shown: the held connections and the sign-in.
func (m *Microsoft) View(session string) ([]MicrosoftConnectionView, *MicrosoftSignInView) {
	conns := []MicrosoftConnectionView{}
	if m.store != nil {
		op, opOK := loadOperator()
		_, serverOK := operatorTool(op, "ms-365-mcp-server")
		for _, name := range m.store.names() {
			c, ok := m.store.read(name)
			if !ok {
				continue
			}
			state := ConnectionUnavailable
			switch app, ok := op.Cell(strings.ToLower(c.TenantID), c.Level); {
			case m.store.rotation(name) == rotationUncertain:
				state = ConnectionSignInRequired
			case opOK && serverOK && ok && app.ClientID == c.ClientID:
				state = ConnectionReady
			}
			conns = append(conns, MicrosoftConnectionView{Name: name, Level: c.Level, State: state})
		}
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	s := m.signin
	if s == nil {
		return conns, nil
	}
	if s.session != session {
		if s.active() {
			return conns, &MicrosoftSignInView{State: SignInBusy}
		}
		return conns, nil
	}
	v := &MicrosoftSignInView{State: s.state, Connection: s.name, Level: s.level, Reason: s.reason}
	if s.state == SignInWaiting {
		v.UserCode, v.URI = s.code, s.uri
		e := s.expires.UTC()
		v.ExpiresAt = &e
	}
	return conns, v
}

// EndSession cancels what session began; the gateway calls it when the
// Settings session ends.
func (m *Microsoft) EndSession(session string) { m.CancelSignIn(session) }

// microsoftSignInState is the sign-in and change state of Microsoft.
type microsoftSignInState struct {
	mu     sync.Mutex
	change sync.Mutex // one connection change at a time
	// holding is set before serving when the use socket was passed.
	holding bool
	signin  *msSignIn
	wg      sync.WaitGroup
	ctx     context.Context
}

// microsoftControlPrefix is the control vocabulary of held connections.
const microsoftControlPrefix = "/v1/microsoft/connections/"

// microsoftControlRequest is the gateway's whole request. Session is the
// gateway's opaque binding of one Settings session; it scopes the sign-in's
// code and cancellation, not authority, which the gateway peer check and
// the gateway's own session checks settled.
type microsoftControlRequest struct {
	Session    string `json:"session"`
	Connection string `json:"connection,omitempty"`
	Level      string `json:"level,omitempty"`
}

// MicrosoftControlReply is the companion's answer: names, levels and closed
// states, and to the session that began it, the sign-in's code. Never a
// token, cache, key or provider identifier.
type MicrosoftControlReply struct {
	Version     int                       `json:"version"`
	Connections []MicrosoftConnectionView `json:"connections"`
	SignIn      *MicrosoftSignInView      `json:"sign_in,omitempty"`
}

func (m *Microsoft) connections(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method != http.MethodPost || r.URL.RawQuery != "" || r.URL.ForceQuery {
		http.Error(w, "invalid request", http.StatusBadRequest)
		return
	}
	var req microsoftControlRequest
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10))
	d.DisallowUnknownFields()
	if d.Decode(&req) != nil || d.Decode(new(json.RawMessage)) != io.EOF || !validSession(req.Session) {
		http.Error(w, "invalid request", http.StatusBadRequest)
		return
	}
	op := strings.TrimPrefix(r.URL.Path, microsoftControlPrefix)
	var err error
	switch op {
	case "status", "cancel", "session-end":
		if req.Connection != "" || req.Level != "" {
			err = ErrRefused
		} else if op != "status" {
			m.CancelSignIn(req.Session)
		}
	case "signin":
		err = m.BeginSignIn(r.Context(), req.Session, req.Connection, req.Level)
	case "disconnect":
		if req.Level != "" {
			err = ErrRefused
		} else {
			ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
			err = m.Disconnect(ctx, req.Connection)
			cancel()
		}
	default:
		http.NotFound(w, r)
		return
	}
	if err != nil {
		http.Error(w, "refused", http.StatusConflict)
		return
	}
	if op == "session-end" {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	conns, signin := m.View(req.Session)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(MicrosoftControlReply{Version: 1, Connections: conns, SignIn: signin})
}

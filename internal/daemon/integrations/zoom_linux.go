//go:build linux

package integrations

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"time"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/msmcp"
	"github.com/open-habitat/open-habitat/internal/uiroutes"
	"golang.org/x/sys/unix"
)

const (
	Zoom         Provider = "zoom"
	zoomServer            = "open_habitat_zoom"
	zoomRedirect          = "http://127.0.0.1/callback"
	zoomScopes            = "user:read:user meeting:write:meeting meeting:read:list_meetings meeting:read:meeting meeting:read:invitation meeting:delete:meeting"
	zoomGuide             = "Use the `open_habitat_zoom` MCP tools for the person's own Zoom meetings. Create one-off meetings with an explicit start time, IANA time zone and duration. Return the guest link, meeting ID, passcode and invitation text; creation does not invite anyone. Delete asks the person first in a Habitat browser conversation.\n\nFor `create-meeting`, reuse the same request key for the same requested meeting, including when a reply goes missing. Use a stable originating request identifier where available, or choose one before the first call and keep it for that request. Never switch keys to work around an unknown outcome. List and inspect the person's meetings, then ask them to identify the meeting if you cannot distinguish it. Even an empty list cannot prove creation failed. Never recreate automatically."
)

type zoomApp struct {
	ClientID string `json:"client_id"`
}

func (env Env) zoomClientID() string {
	cfg, ok := env.config()
	if ok && cfg.Zoom != nil && integrationapps.Usable("zoom", map[string]string{"client_id": cfg.Zoom.ClientID}) {
		return cfg.Zoom.ClientID
	}
	return ""
}

type zoom struct {
	// Only tests replace either endpoint. Never take a URL from a token response.
	oauthBase, apiBase string
	http               *http.Client
}

func (*zoom) Provider() Provider     { return Zoom }
func (*zoom) Login() LoginKind       { return PastedRedirect }
func (*zoom) Services() []string     { return []string{"meetings"} }
func (*zoom) Available(env Env) bool { return env.zoomClientID() != "" && filepath.IsAbs(env.Relay) }
func (*zoom) Skill(_ Env, _ string) SkillAccount {
	return SkillAccount{Label: "Zoom", Kinds: []string{"meetings"}, Body: zoomGuide, SettingsPath: uiroutes.AgentDataConnection(string(Zoom), zoomServer, "")}
}

type zoomGrant struct {
	ClientID     string    `json:"client_id"`
	Host         string    `json:"host"`
	Email        string    `json:"email,omitempty"`
	Access       string    `json:"access"`
	Refresh      string    `json:"refresh"`
	Expires      time.Time `json:"expires"`
	RefreshUntil time.Time `json:"refresh_until"`
	Unverified   bool      `json:"unverified,omitempty"`
}

func zoomDir(env Env, create bool) (int, error) {
	fd, err := openHomeDir(env.Home, create, ".local", "state", "open-habitat", "zoom")
	if err != nil {
		return -1, err
	}
	var st unix.Stat_t
	if unix.Fstat(fd, &st) != nil || st.Mode&0077 != 0 {
		unix.Close(fd)
		return -1, ToolFailed
	}
	return fd, nil
}

// The lock also covers two overlapping daemons during a restart, not merely
// two goroutines in the same process. Hold it until the rotated pair is saved.
func lockZoom(ctx context.Context, env Env) (fd int, release func(), err error) {
	fd, err = zoomDir(env, true)
	if err != nil {
		return -1, nil, ToolFailed
	}
	lock, err := unix.Openat(fd, "lock", unix.O_RDWR|unix.O_CREAT|unix.O_NOFOLLOW|unix.O_NONBLOCK|unix.O_CLOEXEC, 0600)
	if err != nil {
		unix.Close(fd)
		return -1, nil, ToolFailed
	}
	closeFDs := func() { unix.Close(lock); unix.Close(fd) }
	var st unix.Stat_t
	if unix.Fstat(lock, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Mode&0077 != 0 || st.Uid != uint32(os.Geteuid()) {
		closeFDs()
		return -1, nil, ToolFailed
	}
	for ctx.Err() == nil {
		err = unix.Flock(lock, unix.LOCK_EX|unix.LOCK_NB)
		if err == nil {
			return fd, closeFDs, nil
		}
		if !errors.Is(err, unix.EWOULDBLOCK) {
			break
		}
		select {
		case <-ctx.Done():
		case <-time.After(20 * time.Millisecond):
		}
	}
	closeFDs()
	return -1, nil, ToolFailed
}

const zoomGrantFile = "grant.json"

func readZoomGrant(fd int) (zoomGrant, error) {
	var g zoomGrant
	data, err := readFileAt(fd, zoomGrantFile, 32<<10)
	if err != nil {
		return g, err
	}
	if json.Unmarshal(data, &g) != nil || g.ClientID == "" || g.Host == "" || g.Expires.IsZero() {
		return zoomGrant{}, ToolFailed
	}
	return g, nil
}

func readZoomHome(env Env) (zoomGrant, error) {
	fd, err := zoomDir(env, false)
	if err != nil {
		return zoomGrant{}, err
	}
	defer unix.Close(fd)
	return readZoomGrant(fd)
}

func saveZoomGrant(fd int, g zoomGrant) error {
	data, _ := json.Marshal(g)
	if writeFileAt(fd, zoomGrantFile, data, 0600) != nil {
		return ToolFailed
	}
	return nil
}

func (*zoom) Accounts(env Env) ([]string, error) {
	if _, err := readZoomHome(env); err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, nil
		}
		return nil, err
	}
	return []string{zoomServer}, nil
}

func (*zoom) SignIn(env Env, _ string) *SignIn {
	g, err := readZoomHome(env)
	if err != nil || g.ClientID != env.zoomClientID() {
		return nil
	}
	return &SignIn{ExpiresAt: g.Expires.UTC().Format(time.RFC3339), Renews: g.Refresh != "" && time.Now().Before(g.RefreshUntil)}
}

// The ordinary catalog read never spends a refresh token. Check is explicit.
func (z *zoom) Check(_ context.Context, env Env, _ string) []Service {
	g, err := readZoomHome(env)
	state := StateUnknown
	if err == nil {
		state = StateOK
		if g.Unverified {
			state = StateUnknown
		}
		if g.ClientID != env.zoomClientID() || g.Access == "" || (!time.Now().Before(g.Expires) && (g.Refresh == "" || !time.Now().Before(g.RefreshUntil))) {
			state = StateLoginExpired
		}
	}
	return []Service{{ID: "meetings", State: state}}
}

func (c *Catalog) zoomRelay() *msmcp.ZoomTools {
	z, ok := c.entry(Zoom).(*zoom)
	if !ok {
		return nil
	}
	env := c.env
	return &msmcp.ZoomTools{Available: func() bool {
		if !z.Available(env) {
			return false
		}
		_, err := readZoomHome(env)
		return err == nil
	}, Tools: zoomTools, Call: func(ctx context.Context, name string, raw json.RawMessage, asked bool) (any, error) {
		return z.toolCall(ctx, env, name, raw, asked)
	}}
}

func (c *Catalog) checkZoom(w http.ResponseWriter, r *http.Request, e Entry) {
	z, ok := e.(*zoom)
	if !ok || !z.Available(c.env) {
		fail(w, 409, "provider_unavailable")
		return
	}
	if exists, err := c.has(e, zoomServer); err != nil || !exists {
		fail(w, 409, string(AccountMissing))
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	state := z.checkLive(ctx, c.env)
	a := c.check(ctx, e, zoomServer)
	a.Services = []Service{{ID: "meetings", State: state}}
	accounts, _ := c.accounts()
	reply(w, changeView{SchemaVersion: 1, Account: &a, Skill: skillState(c.env.Home, c.skillAccounts(accounts))})
}

func (z *zoom) checkLive(ctx context.Context, env Env) ServiceState {
	fd, unlock, err := lockZoom(ctx, env)
	if err != nil {
		return StateUnknown
	}
	defer unlock()
	g, err := z.access(ctx, env, fd)
	if err != nil {
		return zoomCheckState(err)
	}
	host, _, err := z.identity(ctx, g.Access)
	if errors.Is(err, CredentialsRejected) {
		_ = z.invalidate(fd, g)
	}
	if err != nil {
		return zoomCheckState(err)
	}
	if host != g.Host {
		_ = z.invalidate(fd, g)
		return StateLoginExpired
	}
	return StateOK
}

func zoomCheckState(err error) ServiceState {
	if errors.Is(err, CredentialsRejected) || errors.Is(err, AccountMismatch) {
		return StateLoginExpired
	}
	return StateUnknown
}

func (z *zoom) oauth() string {
	if z.oauthBase != "" {
		return z.oauthBase
	}
	return "https://zoom.us"
}
func (z *zoom) api() string {
	if z.apiBase != "" {
		return z.apiBase
	}
	return "https://api.zoom.us/v2"
}

// Never follow a redirect with credentials, nor return provider errors: the
// response or a transport error can include the very URL/token we must hide.
func (z *zoom) request(ctx context.Context, method, target, token, contentType string, body io.Reader, out any) (int, error) {
	req, err := http.NewRequestWithContext(ctx, method, target, body)
	if err != nil {
		return 0, ToolFailed
	}
	// A create must not be replayed by the HTTP transport, even on a reused connection.
	req.GetBody = nil
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	client := http.Client{Timeout: 12 * time.Second}
	if z.http != nil {
		client = *z.http
	}
	client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	res, err := client.Do(req)
	if err != nil {
		return 0, ToolFailed
	}
	defer res.Body.Close()
	status := res.StatusCode
	if status < 200 || status >= 300 {
		return status, ToolFailed
	}
	if out != nil {
		const limit = 2 << 20
		data, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
		if err != nil || len(data) > limit || json.Unmarshal(data, out) != nil {
			return status, ToolFailed
		}
	}
	return status, nil
}

func (z *zoom) token(ctx context.Context, clientID string, form url.Values) (zoomGrant, error) {
	form.Set("client_id", clientID)
	var t struct {
		Access  string `json:"access_token"`
		Refresh string `json:"refresh_token"`
		Type    string `json:"token_type"`
		Scope   string `json:"scope"`
		Expires int    `json:"expires_in"`
	}
	status, err := z.request(ctx, http.MethodPost, z.oauth()+"/oauth/token", "", "application/x-www-form-urlencoded", strings.NewReader(form.Encode()), &t)
	if status == 400 || status == 401 || status == 403 {
		return zoomGrant{}, CredentialsRejected
	}
	if err != nil {
		return zoomGrant{}, err
	}
	needed := strings.Fields(zoomScopes)
	granted := strings.Fields(t.Scope)
	for _, s := range needed {
		found := false
		for _, a := range granted {
			found = found || a == s
		}
		if !found {
			return zoomGrant{}, PermissionRefused
		}
	}
	if len(granted) != len(needed) {
		return zoomGrant{}, PermissionRefused
	}
	if !strings.EqualFold(t.Type, "bearer") || !zoomToken(t.Access) || !zoomToken(t.Refresh) || t.Expires <= 0 || t.Expires > 3600 {
		return zoomGrant{}, ToolFailed
	}
	now := time.Now()
	return zoomGrant{ClientID: clientID, Access: t.Access, Refresh: t.Refresh, Expires: now.Add(time.Duration(t.Expires) * time.Second), RefreshUntil: now.Add(90 * 24 * time.Hour)}, nil
}

func zoomToken(s string) bool {
	return s != "" && len(s) <= 8192 && strings.IndexFunc(s, func(r rune) bool { return r < '!' || r > '~' }) < 0
}

func (z *zoom) identity(ctx context.Context, access string) (string, string, error) {
	var u struct {
		ID    string `json:"id"`
		Email string `json:"email"`
	}
	status, err := z.request(ctx, http.MethodGet, z.api()+"/users/me", access, "", nil, &u)
	if status == 401 || status == 403 {
		return "", "", CredentialsRejected
	}
	if err != nil || u.ID == "" || len(u.ID) > 256 {
		return "", "", ToolFailed
	}
	email := strings.ToLower(u.Email)
	if !ValidAddress(email) || strings.Contains(email, access) {
		email = ""
	}
	return u.ID, email, nil
}

func (*zoom) invalidate(fd int, g zoomGrant) error {
	g.Access, g.Refresh = "", ""
	return saveZoomGrant(fd, g)
}

func (z *zoom) access(ctx context.Context, env Env, fd int) (zoomGrant, error) {
	g, err := readZoomGrant(fd)
	if err != nil || g.ClientID != env.zoomClientID() || g.Access == "" {
		return zoomGrant{}, CredentialsRejected
	}
	if time.Until(g.Expires) > 30*time.Second {
		if g.Unverified {
			return z.verifyRotatedGrant(ctx, fd, g)
		}
		return g, nil
	}
	if g.Refresh == "" || !time.Now().Before(g.RefreshUntil) {
		return zoomGrant{}, CredentialsRejected
	}
	// The old refresh token may be spent even if the reply is lost. Fence
	// it durably before sending, so a restart or concurrent call cannot
	// resubmit it. A lost pair requires sign-in; keep the old access only
	// so disconnect can still try to revoke it.
	refresh := g.Refresh
	g.Refresh, g.Expires = "", time.Now()
	if err := saveZoomGrant(fd, g); err != nil {
		return zoomGrant{}, err
	}
	next, err := z.token(ctx, g.ClientID, url.Values{"grant_type": {"refresh_token"}, "refresh_token": {refresh}})
	if err != nil {
		return zoomGrant{}, CredentialsRejected
	}
	// Persist the rotated pair even if the caller now goes away. The next
	// call must not spend the previous refresh token again.
	next.Host, next.Email, next.Unverified = g.Host, g.Email, true
	if err := saveZoomGrant(fd, next); err != nil {
		return zoomGrant{}, err
	}
	return z.verifyRotatedGrant(ctx, fd, next)
}

// A fresh pair cannot make calls until /users/me is again the pinned user.
// A transient identity failure leaves the new pair for the next check, not
// permission to spend the old refresh token or act under an unverified one.
func (z *zoom) verifyRotatedGrant(ctx context.Context, fd int, g zoomGrant) (zoomGrant, error) {
	host, email, err := z.identity(ctx, g.Access)
	if errors.Is(err, CredentialsRejected) || (err == nil && host != g.Host) {
		_ = z.invalidate(fd, g)
		return zoomGrant{}, CredentialsRejected
	}
	if err != nil {
		return zoomGrant{}, err
	}
	if strings.Contains(email, g.Refresh) {
		email = ""
	}
	g.Email, g.Unverified = email, false
	if err := saveZoomGrant(fd, g); err != nil {
		return zoomGrant{}, err
	}
	return g, nil
}

type zoomLogin struct {
	z                         *zoom
	env                       Env
	clientID, state, verifier string
	until                     time.Time
	code                      chan string
	grant                     zoomGrant
	renewing                  bool
	consumed                  atomic.Bool
}

func (z *zoom) StartLogin(ctx context.Context, env Env, address string) (Login, error) {
	if !z.Available(env) {
		return nil, ToolFailed
	}
	until, _ := ctx.Deadline()
	return &zoomLogin{z: z, env: env, clientID: env.zoomClientID(), state: zoomRandom(), verifier: zoomRandom(), until: until, code: make(chan string, 1), renewing: address != ""}, nil
}

func zoomRandom() string {
	var b [32]byte
	rand.Read(b[:])
	return base64.RawURLEncoding.EncodeToString(b[:])
}

func (l *zoomLogin) Prompt(context.Context) (Prompt, error) {
	hash := sha256.Sum256([]byte(l.verifier))
	q := url.Values{"client_id": {l.clientID}, "response_type": {"code"}, "redirect_uri": {zoomRedirect}, "state": {l.state}, "code_challenge": {base64.RawURLEncoding.EncodeToString(hash[:])}, "code_challenge_method": {"S256"}}
	// Zoom takes the scopes from the Marketplace registration; the exchange
	// refuses anything other than that exact, non-admin grant.
	return Prompt{AuthorizationURL: l.z.oauth() + "/oauth/authorize?" + q.Encode(), RedirectPrefix: zoomRedirect, ExpiresAt: l.until}, nil
}

func (l *zoomLogin) Redirect(ctx context.Context, raw string) error {
	u, err := url.Parse(raw)
	if err != nil || !validRedirect(zoomRedirect, raw) || u.Host != "127.0.0.1" || u.EscapedPath() != "/callback" || u.User != nil || u.Fragment != "" || !time.Now().Before(l.until) {
		return RedirectRejected
	}
	q, err := url.ParseQuery(u.RawQuery)
	if err != nil || len(q) != 2 || len(q["state"]) != 1 || len(q["code"]) != 1 || subtle.ConstantTimeCompare([]byte(q.Get("state")), []byte(l.state)) != 1 || !zoomToken(q.Get("code")) {
		return RedirectRejected
	}
	if !l.consumed.CompareAndSwap(false, true) {
		return RedirectRejected
	}
	select {
	case l.code <- q.Get("code"):
		return nil
	case <-ctx.Done():
		return Cancelled
	default:
		return RedirectRejected
	}
}

func (l *zoomLogin) Wait(ctx context.Context) (string, error) {
	select {
	case <-ctx.Done():
		return "", ctx.Err()
	case code := <-l.code:
		grant, err := l.z.token(ctx, l.clientID, url.Values{"grant_type": {"authorization_code"}, "code": {code}, "redirect_uri": {zoomRedirect}, "code_verifier": {l.verifier}})
		if err != nil {
			return "", err
		}
		grant.Host, grant.Email, err = l.z.identity(ctx, grant.Access)
		if err != nil {
			return "", err
		}
		if strings.Contains(grant.Email, grant.Refresh) {
			grant.Email = ""
		}
		l.grant = grant
		return zoomServer, nil
	}
}

func (l *zoomLogin) Cancel() {} // the shared attempt cancels the contexts

func (l *zoomLogin) Commit(ctx context.Context, _ string) error {
	fd, unlock, err := lockZoom(ctx, l.env)
	if err != nil {
		return err
	}
	defer unlock()
	if l.env.zoomClientID() != l.clientID || ctx.Err() != nil {
		return ToolFailed
	}
	old, err := readZoomGrant(fd)
	switch {
	case err == nil && old.Host != l.grant.Host:
		return AccountMismatch
	case errors.Is(err, os.ErrNotExist) && l.renewing:
		return AccountMismatch
	case err != nil && !errors.Is(err, os.ErrNotExist):
		return ToolFailed
	}
	if err := zoomRegister(ctx, l.env, false); err != nil {
		return err
	}
	return saveZoomGrant(fd, l.grant)
}

func zoomRegister(ctx context.Context, env Env, remove bool) error {
	piMCPNative.Lock()
	defer piMCPNative.Unlock()
	root, servers, err := microsoftPiServers(env)
	if err != nil {
		return ToolFailed
	}
	entry, _ := json.Marshal(map[string]any{"command": env.Relay, "args": []string{"mcp-relay", "zoom"}})
	for name, raw := range servers {
		if folded(name) != zoomServer {
			continue
		}
		if name != zoomServer || !sameEntry(raw, entry) {
			if remove {
				return nil
			}
			return ToolFailed
		}
		if !remove {
			return nil
		}
	}
	if remove {
		if _, ok := servers[zoomServer]; !ok {
			return nil
		}
		delete(servers, zoomServer)
	} else {
		servers[zoomServer] = entry
	}
	return writePiServers(ctx, env, "register", root, servers)
}

func (z *zoom) Remove(ctx context.Context, env Env, _ string) error {
	fd, unlock, err := lockZoom(ctx, env)
	if err != nil {
		return err
	}
	defer unlock()
	g, err := readZoomGrant(fd)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return ToolFailed
	}
	if err == nil {
		if err := unix.Unlinkat(fd, zoomGrantFile, 0); err != nil || unix.Fsync(fd) != nil {
			return ToolFailed
		}
	}
	// Local removal wins even if unregistering the now-inert Pi entry or
	// the best-effort network revocation fails.
	_ = zoomRegister(context.WithoutCancel(ctx), env, true)
	if g.Access == "" {
		return RevokeFailed
	}
	form := url.Values{"client_id": {g.ClientID}, "token": {g.Access}}
	var result struct {
		Status string `json:"status"`
	}
	if _, err := z.request(ctx, http.MethodPost, z.oauth()+"/oauth/revoke", "", "application/x-www-form-urlencoded", strings.NewReader(form.Encode()), &result); err != nil || result.Status != "success" {
		return RevokeFailed
	}
	return nil
}

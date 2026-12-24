//go:build linux

package daemon

import (
	"bufio"
	"context"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os/exec"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	agyLoginPath  = acpPath + "/account"
	agyLogoutPath = agyLoginPath + "/logout"
	agyCheckLimit = 5 * time.Second
)

type agyLoginView struct {
	SchemaVersion int    `json:"schema_version"`
	State         string `json:"state"`
	AttemptID     string `json:"attempt_id,omitempty"`
	URL           string `json:"verification_uri,omitempty"`
}

// Only the owning browser session can see or act on the login lease. The
// native runtime owns the exchange and store; the code goes once to stdin.
type agyLogin struct {
	mu             sync.Mutex
	attempt        *agyLoginAttempt
	checking       bool
	fixtureTimeout time.Duration
}

type agyLoginAttempt struct {
	owner    string
	view     agyLoginView
	child    *agyChild // non-nil until reaped, including after cancellation
	cancel   context.CancelFunc
	released chan struct{}
	finished time.Time
}

func agyView(state string) agyLoginView { return agyLoginView{SchemaVersion: 1, State: state} }

var agyVersion = regexp.MustCompile(`^([0-9]{1,6})\.([0-9]{1,6})\.([0-9]{1,6})$`)
var agyCode = regexp.MustCompile(`^[A-Za-z0-9_/.~+%=-]+$`)

func agyAuthorizationURL(raw string) bool {
	if len(raw) > 4096 || !strings.HasPrefix(raw, "https://") || strings.ContainsAny(raw, " \t\\#") {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil || u.Host != "accounts.google.com" || u.User != nil || u.EscapedPath() != "/o/oauth2/auth" {
		return false
	}
	q, err := url.ParseQuery(u.RawQuery)
	if err != nil {
		return false
	}
	for _, v := range q {
		if len(v) != 1 {
			return false
		}
	}
	return q.Get("response_type") == "code" && q.Get("redirect_uri") == "https://antigravity.google/oauth-callback" && q.Get("code_challenge_method") == "S256" && q.Get("state") != "" && q.Get("code_challenge") != ""
}

func (c *ConversationController) agyStatus(ctx context.Context) string {
	ctx, cancel := context.WithTimeout(ctx, agyCheckLimit)
	defer cancel()
	var out limitedOutput
	if err := c.agyCommand(ctx, &out, "--version"); err != nil || out.overflow {
		return "unavailable"
	}
	parts := agyVersion.FindStringSubmatch(strings.TrimSpace(string(out.data)))
	if parts == nil {
		return "unavailable"
	}
	major, _ := strconv.Atoi(parts[1])
	minor, _ := strconv.Atoi(parts[2])
	patch, _ := strconv.Atoi(parts[3])
	if major == 0 || major == 1 && (minor < 5 || minor == 5 && patch < 28) {
		return "upgrade_required"
	}
	err := c.agyCommand(ctx, io.Discard, "login", "--status")
	if err == nil {
		return "signed_in"
	}
	var exit *exec.ExitError
	if ctx.Err() == nil && errors.As(err, &exit) && exit.ExitCode() == 1 {
		return "signed_out"
	}
	return "unavailable"
}

func (c *ConversationController) agyCommand(ctx context.Context, out io.Writer, args ...string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	child, err := launchAGY(c.agyBinary(), c.home, c.cfg.Username, c.home, c.home, args...)
	if err != nil {
		return err
	}
	defer child.stop()
	stop := context.AfterFunc(ctx, child.stop)
	defer stop()
	_ = child.in.Close()
	_, _ = io.Copy(out, child.out)
	<-child.reaped
	if err := ctx.Err(); err != nil {
		return err
	}
	return child.exitErr
}

func (c *ConversationController) beginAGYLogin(owner string) agyLoginView {
	a := &c.agyLogin
	id, ok := uuid()
	if !ok {
		return agyView("unavailable")
	}
	limit := 5 * time.Minute
	if a.fixtureTimeout > 0 && c.fixture {
		limit = a.fixtureTimeout
	}
	ctx, cancel := context.WithTimeout(context.Background(), limit)
	child, err := launchAGY(c.agyBinary(), c.home, c.cfg.Username, c.home, c.home, "login", "--no-browser")
	if err != nil {
		cancel()
		return agyView("unavailable")
	}
	view := agyView("pending")
	view.AttemptID = id
	p := &agyLoginAttempt{owner: owner, view: view, child: child, cancel: cancel, released: make(chan struct{})}
	a.attempt = p
	go func() {
		defer close(p.released)
		defer cancel()
		stop := context.AfterFunc(ctx, child.stop)
		defer stop()
		scan := bufio.NewScanner(child.out)
		scan.Buffer(make([]byte, 1024), 8192)
		for scan.Scan() {
			line := strings.TrimSpace(scan.Text())
			if agyAuthorizationURL(line) {
				a.mu.Lock()
				if p.view.State == "pending" && ctx.Err() == nil {
					p.view.State, p.view.URL = "code", line
				}
				a.mu.Unlock()
			}
		}
		if scan.Err() != nil {
			child.stop()
		}
		<-child.reaped
		child.stop()
		state := "failed"
		if errors.Is(ctx.Err(), context.DeadlineExceeded) {
			state = "expired"
		} else if child.exitErr == nil && ctx.Err() == nil {
			state = c.agyStatus(ctx)
			if state != "signed_in" {
				state = "failed"
			}
		}
		a.mu.Lock()
		if p.view.State != "cancelled" {
			p.view.State = state
		}
		p.view.URL = ""
		p.finished = time.Now()
		p.child = nil
		a.mu.Unlock()
	}()
	return view
}

// A stop keeps the mutation fence until the original process has been reaped.
func (a *agyLogin) cancelActive() <-chan struct{} {
	a.mu.Lock()
	defer a.mu.Unlock()
	if p := a.attempt; p != nil && p.child != nil {
		p.view.State, p.view.URL = "cancelled", ""
		p.cancel()
		return p.released
	}
	return nil
}

func (c *ConversationController) agyAccount(w http.ResponseWriter, r *http.Request) {
	// Under a site rule the sign-in can be read and removed, not started.
	if !c.acpEnabled() && !(experimentChosen(c.home, acpFeature) && (r.Method == http.MethodGet || r.URL.Path == agyLogoutPath)) || c.agyControllerClosed() {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	tokens := r.Header.Values("X-Agent-Host-Session")
	if len(tokens) != 1 || !sessionToken.MatchString(tokens[0]) {
		snapshotError(w, 403, "cross_user_denied")
		return
	}
	owner := tokens[0]
	logout := r.URL.Path == agyLogoutPath
	var body struct {
		ID   string `json:"attempt_id"`
		Code string `json:"code"`
	}
	if logout && r.Method != http.MethodPost {
		snapshotError(w, 405, "method_not_allowed")
		return
	}
	switch r.Method {
	case http.MethodPut, http.MethodDelete:
		if decodeControl(r, &body, 4096) != nil || !sessionIDPattern.MatchString(body.ID) || (r.Method == http.MethodPut && (len(body.Code) < 8 || len(body.Code) > 2048 || !agyCode.MatchString(body.Code))) || (r.Method == http.MethodDelete && body.Code != "") {
			snapshotError(w, 400, "invalid_request")
			return
		}
	case http.MethodGet, http.MethodPost:
		if r.ContentLength != 0 || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
	default:
		snapshotError(w, 405, "method_not_allowed")
		return
	}
	if (r.Method == http.MethodPost && !logout || r.Method == http.MethodPut) && c.antigravityOff(w) {
		return
	}
	a := &c.agyLogin
	a.mu.Lock()
	p := a.attempt
	if r.Method == http.MethodPut || r.Method == http.MethodDelete {
		defer a.mu.Unlock()
		if p == nil || p.owner != owner || p.view.AttemptID != body.ID {
			snapshotError(w, 404, "attempt_not_found")
			return
		}
		if p.child != nil && r.Method == http.MethodDelete {
			p.view.State, p.view.URL = "cancelled", ""
			p.cancel()
		} else if r.Method == http.MethodPut {
			if p.child == nil || p.view.State != "code" {
				snapshotError(w, 409, "attempt_active")
				return
			}
			p.view.State, p.view.URL = "verifying", ""
			_ = p.child.in.SetWriteDeadline(time.Now().Add(time.Second))
			if _, err := io.WriteString(p.child.in, body.Code+"\n"); err != nil {
				p.cancel()
			}
			_ = p.child.in.Close()
		}
		historyJSON(w, p.view)
		return
	}
	if p != nil && p.owner == owner && r.Method == http.MethodGet && p.child != nil {
		view := p.view
		a.mu.Unlock()
		historyJSON(w, view)
		return
	}
	if a.checking || (p != nil && p.child != nil) {
		a.mu.Unlock()
		historyJSON(w, agyView("busy"))
		return
	}
	a.checking = true
	a.mu.Unlock()
	defer func() { a.mu.Lock(); a.checking = false; a.mu.Unlock() }()
	ctx := r.Context()
	if logout {
		// Leaving Settings must not stop the write after ACP children have
		// already been interrupted. Both native steps have their own deadline.
		ctx = context.WithoutCancel(ctx)
	}
	state := c.agyStatus(ctx)
	if logout && (state == "signed_in" || state == "signed_out") {
		state = c.agySignOut(ctx)
	}
	if r.Method == http.MethodPost && !logout && state == "signed_out" {
		a.mu.Lock()
		if !c.acpEnabled() || c.agyControllerClosed() {
			a.mu.Unlock()
			snapshotError(w, 404, "resource_not_found")
			return
		}
		view := c.beginAGYLogin(owner)
		a.mu.Unlock()
		historyJSON(w, view)
		return
	}
	view := agyView(state)
	a.mu.Lock()
	if logout || state == "signed_in" {
		a.attempt = nil
	} else if p != nil && !p.finished.IsZero() {
		// Use the last outcome for feedback, never as the account's status.
		// Cancellation may race agy writing a successful sign-in to its store.
		if time.Since(p.finished) > time.Minute {
			a.attempt = nil
		} else if state == "signed_out" && r.Method == http.MethodGet && p.owner == owner && p.view.State != "signed_in" {
			view = p.view
		}
	}
	a.mu.Unlock()
	historyJSON(w, view)
}

func (c *ConversationController) agyControllerClosed() bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.closed
}

// A live ACP child may still hold the old authenticated session. Close and
// reap these children before native logout, and fence new ones until it exits.
func (c *ConversationController) agySignOut(parent context.Context) string {
	c.mu.Lock()
	if c.closed || !experimentChosen(c.home, acpFeature) {
		c.mu.Unlock()
		return "unavailable"
	}
	c.acpSigningOut = true
	children := make([]*acpSession, 0, c.acpRunning)
	for _, s := range c.acpSessions {
		children = append(children, s)
	}
	c.mu.Unlock()
	defer func() { c.mu.Lock(); c.acpSigningOut = false; c.mu.Unlock() }()
	ctx, cancel := context.WithTimeout(parent, agyCheckLimit)
	defer cancel()
	for _, s := range children {
		s.finish()
	}
	for _, s := range children {
		select {
		case <-s.released:
		case <-ctx.Done():
			return "sign_out_failed"
		}
	}
	// A status read cannot prove that the store accepted a removal. Require
	// the explicit native action even if the earlier read said signed out.
	if err := c.agyCommand(ctx, io.Discard, "logout"); err != nil {
		return "sign_out_failed"
	}
	if c.agyStatus(ctx) != "signed_out" {
		return "sign_out_failed"
	}
	return "signed_out"
}

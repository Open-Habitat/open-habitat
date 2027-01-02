package integrations

import (
	"context"
	"encoding/hex"
	"errors"
	"net/http"
	"regexp"
	"time"

	"github.com/open-habitat/open-habitat/internal/nativegh"
	"github.com/open-habitat/open-habitat/internal/transport"
)

const GitHub Provider = "github"
const GitHubPath = "/api/v1/integrations/github"

func githubCodeHostSession(r *http.Request) bool {
	return r.Header.Get("X-Agent-Host-Local-Passkey") == "1" || transport.OIDCCodeHost(r)
}

// A silent or interactive process must not hold the native login slot for
// the full device window, which is for the person's approval after the code.
const githubPromptTimeout = 12 * time.Second

var githubGeneration = regexp.MustCompile(`^[0-9a-f]{64}$`)

// GitHubCodeHost is a browser-only entry in the relay, not an integration
// account in the personal-data catalog. In particular the generic tool cleanup
// must not discard a native account after cancellation.
type GitHubCodeHost interface {
	ConnectDevice(context.Context, func(string)) (nativegh.CodeHostAccount, error)
	Observe(context.Context) (nativegh.CodeHostAccount, error)
	Disconnect(context.Context, [32]byte) error
}

func (c *Catalog) githubRequest(w http.ResponseWriter, r *http.Request) {
	if c.github == nil || !githubCodeHostSession(r) || r.Method == http.MethodDelete && r.Header.Get("X-Agent-Host-Local-Passkey") != "1" {
		fail(w, 403, "cross_user_denied")
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(25 * time.Second))
	view := map[string]any{"schema_version": 1, "state": "disconnected"}
	switch r.Method {
	case http.MethodGet:
		if r.ContentLength != 0 || len(r.TransferEncoding) != 0 {
			fail(w, 400, "invalid_request")
			return
		}
		account, err := c.github.Observe(r.Context())
		if err != nil {
			fail(w, 503, "native_unavailable")
			return
		}
		if account.ID != 0 {
			view["state"] = "connected"
			view["login"] = account.Login
			view["generation"] = hex.EncodeToString(account.Generation[:])
		}
	case http.MethodDelete:
		// No public DELETE proxy exists for this route. The gateway makes
		// this request only when its disconnect ceremony has succeeded.
		var in struct {
			Generation string `json:"generation"`
		}
		if decode(r, &in, 256) != nil || !githubGeneration.MatchString(in.Generation) {
			fail(w, 400, "invalid_request")
			return
		}
		var generation [32]byte
		_, _ = hex.Decode(generation[:], []byte(in.Generation))
		if err := c.github.Disconnect(r.Context(), generation); err != nil {
			fail(w, 503, "native_unavailable")
			return
		}
	default:
		fail(w, 405, "method_not_allowed")
		return
	}
	reply(w, view)
}

func WithGitHubCodeHost(host GitHubCodeHost) func(*Catalog) {
	return func(c *Catalog) { c.github = host }
}

type gitHubRenewal func(context.Context, string, bool, func(string), func(func() error) error) error

func WithGitHubRenewal(site bool, renew gitHubRenewal) func(*Catalog) {
	return func(c *Catalog) { c.githubSite, c.githubRenew = site, renew }
}

func (c *Catalog) startGitHub(owner, repository string, oidc bool) error {
	r := &c.relay
	r.mu.Lock()
	defer r.mu.Unlock()
	if (repository == "" && c.github == nil || repository != "" && c.githubRenew == nil) || !sessionOwner.MatchString(owner) || r.closed {
		return errAttemptMissing
	}
	if old := r.attempts[GitHub]; old != nil && (!finished(old.state) || !channelClosed(old.done)) {
		return errAttemptActive
	}
	until := c.now().Add(15 * time.Minute)
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Minute)
	a := &attempt{owner: owner, id: c.attemptID(), provider: GitHub, relogin: repository != "", repository: repository, state: "starting", cancel: cancel, until: until, done: make(chan struct{})}
	r.put(a)
	c.background.Add(1)
	go func() {
		defer c.background.Done()
		defer close(a.done)
		defer cancel()
		promptTimer := time.AfterFunc(githubPromptTimeout, cancel)
		defer promptTimer.Stop()
		prompt := func(code string) {
			if !promptTimer.Stop() {
				// The timeout owns this attempt even if its callback has not run yet.
				cancel()
				return
			}
			c.setAttempt(a, func() {
				a.state = "device_code"
				a.prompt = Prompt{VerificationURI: nativegh.DeviceVerificationURI, UserCode: code, ExpiresAt: until}
			})
		}
		var err error
		if repository == "" {
			_, err = c.github.ConnectDevice(ctx, prompt)
		} else {
			err = c.githubRenew(ctx, repository, oidc, prompt, func(install func() error) error {
				r.mu.Lock()
				defer r.mu.Unlock()
				if r.closed || !r.holds(a) || finished(a.state) || ctx.Err() != nil {
					return context.Canceled
				}
				if err := install(); err != nil {
					return err
				}
				a.state, a.prompt = "completed", Prompt{}
				return nil
			})
		}
		c.setAttempt(a, func() {
			a.prompt = Prompt{}
			switch {
			case errors.Is(ctx.Err(), context.DeadlineExceeded), errors.Is(err, context.DeadlineExceeded):
				a.state, a.failure = "failed", Expired
			case errors.Is(err, nativegh.ErrRenewalWrongAccount):
				a.state, a.failure = "failed", AccountMismatch
			case errors.Is(err, nativegh.ErrRenewalChanged):
				a.state, a.failure = "failed", SignInChanged
			case err != nil || ctx.Err() != nil:
				a.state, a.failure = "failed", ToolFailed
			default:
				a.state = "completed"
			}
		})
	}()
	return nil
}

func channelClosed(ch <-chan struct{}) bool {
	select {
	case <-ch:
		return true
	default:
		return false
	}
}

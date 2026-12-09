package integrations

import (
	"context"
	"errors"
	"time"

	"github.com/open-habitat/open-habitat/internal/nativegh"
)

const GitHub Provider = "github"

// GitHubCodeHost is a browser-only entry in the relay, not an integration
// account in the personal-data catalog. In particular the generic tool cleanup
// must not discard a native account after cancellation.
type GitHubCodeHost interface {
	ConnectDevice(context.Context, func(string)) (nativegh.CodeHostAccount, error)
}

func WithGitHubCodeHost(host GitHubCodeHost) func(*Catalog) {
	return func(c *Catalog) { c.github = host }
}

func (c *Catalog) startGitHub(owner string) error {
	r := &c.relay
	r.mu.Lock()
	defer r.mu.Unlock()
	if c.github == nil || !sessionOwner.MatchString(owner) || r.closed {
		return errAttemptMissing
	}
	if old := r.attempts[GitHub]; old != nil && (!finished(old.state) || !channelClosed(old.done)) {
		return errAttemptActive
	}
	until := c.now().Add(15 * time.Minute)
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Minute)
	a := &attempt{owner: owner, id: c.attemptID(), provider: GitHub, state: "starting", cancel: cancel, until: until, done: make(chan struct{})}
	r.put(a)
	c.background.Add(1)
	go func() {
		defer c.background.Done()
		defer close(a.done)
		defer cancel()
		_, err := c.github.ConnectDevice(ctx, func(code string) {
			c.setAttempt(a, func() {
				a.state = "device_code"
				a.prompt = Prompt{VerificationURI: nativegh.DeviceVerificationURI, UserCode: code, ExpiresAt: until}
			})
		})
		c.setAttempt(a, func() {
			a.prompt = Prompt{}
			switch {
			case errors.Is(ctx.Err(), context.DeadlineExceeded), errors.Is(err, context.DeadlineExceeded):
				a.state, a.failure = "failed", Expired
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

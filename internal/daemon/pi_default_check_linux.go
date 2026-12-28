//go:build linux

package daemon

import (
	"context"
	"fmt"
	"sync"
	"time"
)

// One release per device, one in-flight check per daemon. These are transient
// observations, not the default or a record of what the person chose.
const defaultCheckRetry = 30 * time.Second

type defaultCheckKey struct{ credential, model string }

type defaultCheckInput struct {
	Model     string   `json:"model"`
	Supported []string `json:"supported"`
}

type defaultCheckEntry struct {
	key       defaultCheckKey
	attempts  int
	running   bool
	known     bool
	supported []string
	retryAt   time.Time
}

type defaultChecks struct {
	ctx    context.Context
	cancel context.CancelFunc
	mu     sync.Mutex
	closed bool
	entry  *defaultCheckEntry
	work   sync.WaitGroup
}

func newDefaultChecks(ctx context.Context) *defaultChecks {
	ctx, cancel := context.WithCancel(ctx)
	return &defaultChecks{ctx: ctx, cancel: cancel}
}

func (c *defaultChecks) close() {
	c.mu.Lock()
	c.closed = true
	c.cancel()
	c.mu.Unlock()
	c.work.Wait()
}

func (p *PiDevice) defaultCredential() string {
	if aiRouteOff(p.aiLimits(), p.Home, "claude-bridge") != "" {
		return ""
	}
	if s, state := observeClaudeCredential(p.Home); state == "" {
		return fmt.Sprintf("%d:%d:%d:%d", s.dev, s.ino, s.change.Nano(), s.edit.Nano())
	}
	return ""
}

func (c *defaultChecks) cached(credential string) *defaultCheckInput {
	c.mu.Lock()
	defer c.mu.Unlock()
	if e := c.entry; e != nil && e.key.credential == credential && e.known {
		return &defaultCheckInput{Model: e.key.model, Supported: e.supported}
	}
	return nil
}

// A read of a different (possibly ineligible) default ends the old answer's
// lifetime. Only forget the entry that this read actually took a snapshot of.
func (c *defaultChecks) forgetChangedDefault(credential, model string, seen *defaultCheckInput) {
	if seen == nil || model == seen.Model {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if e := c.entry; e != nil && e.known && e.key == (defaultCheckKey{credential, seen.Model}) {
		c.entry = nil
	}
}

// kick never waits for a check. True means another catalog read could see a
// different answer. In particular a check can finish between the native read
// taking its cache snapshot and reaching this point.
func (c *defaultChecks) kick(p *PiDevice, key defaultCheckKey, seen *defaultCheckInput) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.ctx.Err() != nil {
		return false
	}
	e := c.entry
	if e != nil && e.running {
		return true
	}
	if e == nil || e.key != key {
		e = &defaultCheckEntry{key: key}
		c.entry = e
	}
	if e.known {
		return seen == nil || seen.Model != key.model
	}
	if e.attempts >= 2 || time.Now().Before(e.retryAt) {
		return false
	}
	e.running = true
	e.attempts++
	c.work.Add(1)
	go func() {
		defer c.work.Done()
		result, err := p.runModelSettings(c.ctx, p.Home, "probe-default", "", nil, key.credential, nil)
		if err == nil && result.DefaultCheckSupported != nil && len(*result.DefaultCheckSupported) != 0 && c.ctx.Err() == nil {
			// Provider discovery is killable. Once the local transaction starts,
			// join it at shutdown instead of killing its settings lock holder.
			var applied piModelSettingsResult
			applied, err = p.runModelSettings(context.WithoutCancel(c.ctx), p.Home, "follow-default", "", nil, key.credential,
				&defaultCheckInput{Model: key.model, Supported: *result.DefaultCheckSupported})
			if !applied.DefaultCheckMatched {
				result.DefaultCheckSupported = nil
			}
		}
		c.mu.Lock()
		defer c.mu.Unlock()
		e.running = false
		e.known = err == nil && result.DefaultCheckSupported != nil
		if e.known {
			e.supported = *result.DefaultCheckSupported
		} else {
			e.retryAt = time.Now().Add(defaultCheckRetry)
		}
	}()
	return true
}

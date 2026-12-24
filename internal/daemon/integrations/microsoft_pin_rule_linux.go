package integrations

import (
	"context"
	"errors"
)

// A site rule that leaves the folder experiment out pauses syncing (ADR 0050).
// A pass that has begun finishes; the next one does not begin, so nothing is
// uploaded once more on the way out. A first copy and a stop in progress are
// cancelled as at a daemon's end, and go on from their journal. The server copy,
// the confirmation and the journal stay as they are.

var errMicrosoftPinPaused = errors.New("a site rule has paused folder sync")

func (env Env) pinsPaused() bool { return env.PinsPaused != nil && env.PinsPaused() }

// WithPinsPaused supplies the rule to a synthetic host.
func WithPinsPaused(paused func() bool) Option {
	return func(c *Catalog) { c.env.PinsPaused = paused }
}

func (job *microsoftPinJob) ended() bool {
	select {
	case <-job.done:
		return true
	default:
		return false
	}
}

func (job *microsoftPinJob) polling() bool {
	select {
	case <-job.copied:
		return true
	default:
		return false
	}
}

// followPinRule applies the rule to jobs that already run, and starts them
// again when it is lifted. A job that ended because it needs the person's
// attention is not started by this.
func (c *Catalog) followPinRule(ctx context.Context) {
	if (c.env.PinsPaused == nil && c.env.MicrosoftCeiling == nil) || !c.write.TryLock() {
		return
	}
	defer c.write.Unlock()
	if c.env.pinsPaused() {
		c.pinsHeld = true
		for account, job := range c.pinJobs {
			if !job.ended() && !job.polling() {
				c.cancelMicrosoftPin(account)
			}
		}
		return
	}
	for account, job := range c.pinJobs {
		if microsoftRulePauses(c.env, account) && (!job.ended() || errors.Is(job.err, errMicrosoftPinPaused)) {
			c.cancelMicrosoftPin(account)
			c.holdMicrosoftPin(account)
		}
	}
	for account := range c.pinRuleHeld {
		if !microsoftRulePauses(c.env, account) {
			delete(c.pinRuleHeld, account)
			if m, ok := c.entry(Microsoft).(*microsoft); ok {
				c.resumeMicrosoftPin(m, account)
			}
		}
	}
	// A job can notice a pause that came and went between two looks here.
	held := c.pinsHeld
	c.pinsHeld = false
	for account, job := range c.pinJobs {
		if job.ended() && errors.Is(job.err, errMicrosoftPinPaused) {
			delete(c.pinJobs, account)
			held = true
		}
	}
	if !held {
		return
	}
	c.resumeMicrosoftPinsLocked(ctx)
}

func (c *Catalog) holdMicrosoftPin(account string) {
	if c.pinRuleHeld == nil {
		c.pinRuleHeld = make(map[string]bool)
	}
	c.pinRuleHeld[account] = true
}

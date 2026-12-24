//go:build linux

package integrations

import (
	"context"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

// The site's mail_accounts rule (ADR 0050) pauses what Habitat does with IMAP,
// CalDAV and CardDAV accounts, iCloud's included: connecting, renewing and
// checking them, and telling agents about them. The accounts, their passwords
// and their removal stay. himalaya and curl run as the person from their own
// files, so an agent that already knows a command is not stopped by this.

const (
	// StatePaused is a service the site's rule pauses; it was not checked.
	StatePaused ServiceState = "paused"
	// CapabilityOff is a write the site's rules do not allow now.
	CapabilityOff Failure = siterules.CapabilityOff
	// siteRule is the unavailable_reason of a provider that a rule pauses.
	siteRule = "site_rule"
)

// mailRuleEvery bounds how long agents' guidance names a paused account, or
// misses a restored one, without anyone opening the page.
const mailRuleEvery = 30 * time.Second

func mailProvider(p Provider) bool {
	return p == IMAP || p == CalDAV || p == CardDAV || p == Apple
}

// paused reads the rule now. Rules that cannot be read pause as well.
func (env Env) paused(p Provider) bool {
	return mailProvider(p) && env.MailAccounts != nil && !env.MailAccounts()
}

// followMailRule rewrites agents' guidance when the rule has changed since it
// was last written. A catalog busy with a long first pass leaves it to the
// next look.
func (c *Catalog) followMailRule() {
	if c.env.MailAccounts == nil || !c.write.TryLock() {
		return
	}
	defer c.write.Unlock()
	if c.env.paused(IMAP) != c.mailPaused {
		c.reconcile()
	}
}

func (c *Catalog) watchMailRule(ctx context.Context) {
	tick := time.NewTicker(mailRuleEvery)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
			c.followMailRule()
			c.followMicrosoftRule()
			c.followCloudRules()
			c.followPinRule(ctx)
		}
	}
}

// WithMailAccounts supplies the rule to a synthetic host.
func WithMailAccounts(allowed func() bool) Option {
	return func(c *Catalog) { c.env.MailAccounts = allowed }
}

// active leaves out the accounts a rule pauses.
func (c *Catalog) active(accounts []listed) []listed {
	mailPaused := c.env.paused(IMAP)
	out := []listed{}
	for _, a := range accounts {
		p := a.entry.Provider()
		if !(mailPaused && mailProvider(p)) && !(p == Microsoft && microsoftRulePauses(c.env, a.address)) &&
			!(cloudProvider(p) && cloudRulePauses(context.Background(), c.env, p, a.address)) {
			out = append(out, a)
		}
	}
	return out
}

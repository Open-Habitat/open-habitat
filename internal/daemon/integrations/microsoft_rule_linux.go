package integrations

import (
	"slices"

	"github.com/open-habitat/open-habitat/internal/msmcp"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

func (env Env) microsoftCeiling() siterules.MicrosoftLevel {
	if env.MicrosoftCeiling == nil {
		return siterules.MicrosoftFull
	}
	return env.MicrosoftCeiling()
}

// Check effects, not a displayed level (partial grants and guests may have no
// displayed level). Shared mailbox read does not raise the personal grant.
func microsoftPermitsGrant(limit siterules.MicrosoftLevel, scopes map[string]bool) bool {
	switch {
	case scopes["Mail.Send"] || scopes["ChatMessage.Send"] || scopes["ChannelMessage.Send"]:
		return limit.Allows(siterules.MicrosoftFull)
	case scopes["Files.ReadWrite.All"] || scopes["Sites.ReadWrite.All"] || scopes["Calendars.ReadWrite"] || scopes["Contacts.ReadWrite"]:
		return limit.Allows(siterules.MicrosoftNoSend)
	case scopes["Mail.ReadWrite"]:
		return limit.Allows(siterules.MicrosoftDrafts)
	default:
		return limit.Allows(siterules.MicrosoftRead)
	}
}

func microsoftRulePauses(env Env, key string) bool {
	limit := env.microsoftCeiling()
	if limit == siterules.MicrosoftFull {
		return false
	}
	if !limit.Allows(siterules.MicrosoftRead) {
		return true
	}
	n, err := microsoftReadNative(env, key)
	if err != nil {
		return true
	}
	_, level, reason, ok := microsoftAccountApp(env, key, n)
	// Never value an old grant at the level of a replacement app. We can
	// require a known app while narrowed without changing default behavior.
	return !ok || reason != "" || n.client() == "" || microsoftGrantPaused(limit, level, n)
}

func microsoftGrantPaused(limit siterules.MicrosoftLevel, level Level, n microsoftNative) bool {
	return !limit.Allows(siterules.MicrosoftLevel(level)) ||
		!microsoftPermitsGrant(limit, microsoftGranted(n.scopes)) ||
		!microsoftPermitsGrant(limit, microsoftGranted(n.mcpScopes()))
}

func microsoftStartPaused(env Env, level Level) bool {
	limit := env.microsoftCeiling()
	return !limit.Allows(siterules.MicrosoftRead) ||
		slices.Contains(microsoftLevels, level) && !limit.Allows(siterules.MicrosoftLevel(level))
}

func (c *Catalog) followMicrosoftRule() {
	if c.env.MicrosoftCeiling == nil || !c.write.TryLock() {
		return
	}
	defer c.write.Unlock()
	if c.stopping {
		return
	}
	// The managed call paths check independently of this reconciliation.
	if limit := c.env.microsoftCeiling(); limit != c.microsoftLimit {
		c.reconcile()
	}
}

// WithMicrosoftCeiling supplies the applied rule on a synthetic host.
func WithMicrosoftCeiling(read func() siterules.MicrosoftLevel) Option {
	return func(c *Catalog) { c.env.MicrosoftCeiling = read }
}

var errMicrosoftRule = msmcp.ErrCapabilityOff
var microsoftRuleFailure Failure = "microsoft_site_rule"

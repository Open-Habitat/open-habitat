package integrations

import (
	stdmaps "maps"
	"slices"
	"strings"

	"github.com/open-habitat/open-habitat/internal/msmcp"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

func (env Env) microsoftCeiling() siterules.MicrosoftLevel {
	if env.MicrosoftCeiling == nil {
		return siterules.MicrosoftFull
	}
	return env.MicrosoftCeiling()
}

// Check the permission names themselves, not the displayed level (partial
// grants and guests may have no displayed level). A grant can hold both the
// read and read-write scope for a service. Shared mailbox read, when granted
// separately, does not raise the personal grant or the tenant's eligibility.
func microsoftPermitsGrant(limit siterules.MicrosoftLevel, scopes map[string]bool) bool {
	if limit == siterules.MicrosoftFull {
		return true
	}
	if !limit.Allows(siterules.MicrosoftRead) {
		return false
	}
	allowed := map[string]bool{msmcp.SharedMailScope: true}
	for _, l := range microsoftLevels {
		if limit.Allows(siterules.MicrosoftLevel(l)) {
			for _, s := range strings.Fields(microsoftLevelScopes[l]) {
				allowed[s] = true
			}
		}
	}
	for s := range scopes {
		if !allowed[s] && !microsoftIdentity[s] {
			return false
		}
	}
	return true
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
	if !ok || reason != "" || n.client() == "" || microsoftGrantPaused(limit, level, n) {
		return true
	}
	if !limit.Allows(siterules.MicrosoftNoSend) {
		// Early configs did not record granted scopes and default to a
		// writable root. Check the actual sync direction as well.
		roots, err := microsoftRemotes(env, key)
		return err != nil || slices.ContainsFunc(roots, func(r microsoftRemote) bool { return r.Writable })
	}
	return false
}

// Show only the services known to belong to a guest account. A pause is
// not evidence that the remote tenant supplied a personal mailbox.
func microsoftPausedServices(env Env, key string, services []string) []string {
	n, err := microsoftReadNative(env, key)
	if err != nil || !n.mcpFilesOnly {
		return services
	}
	out := []string{"onedrive", "sharepoint"}
	if n.mcpGuestTeams {
		out = append(out, "teams")
	}
	return out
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
	limit := c.env.microsoftCeiling()
	if limit != c.microsoftLimit {
		c.reconcile()
	} else if limit != siterules.MicrosoftFull {
		accounts, _ := c.accounts()
		if !stdmaps.Equal(c.microsoftHeld, c.microsoftPausedAccounts(accounts)) {
			c.reconcile()
		}
	}
}

func (c *Catalog) microsoftPausedAccounts(accounts []listed) map[string]bool {
	if c.env.microsoftCeiling() == siterules.MicrosoftFull {
		return nil
	}
	out := map[string]bool{}
	for _, a := range accounts {
		if a.entry.Provider() == Microsoft && microsoftRulePauses(c.env, a.address) {
			out[a.address] = true
		}
	}
	return out
}

// WithMicrosoftCeiling supplies the applied rule on a synthetic host.
func WithMicrosoftCeiling(read func() siterules.MicrosoftLevel) Option {
	return func(c *Catalog) { c.env.MicrosoftCeiling = read }
}

var errMicrosoftRule = msmcp.ErrCapabilityOff
var microsoftRuleFailure Failure = "microsoft_site_rule"

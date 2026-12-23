package gateway

import (
	"context"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

// The gateway's half of the AI rules (ADR 0050): it gives out the site's key,
// files personal keys with iron and offers routes in onboarding. The rules are
// the outer limit; the model world orders and filters what is inside them.

var (
	errAIRuleConflict       = &OnboardingError{"onboarding_rules_conflict"}
	errSiteRulesUnavailable = &OnboardingError{"site_rules_unavailable"}
)

type siteRuleSnapshots interface {
	ReadSiteRulesSnapshot() (siterules.Snapshot, error)
}

// aiLimits reads the applied rules now. A broker without them is a synthetic or
// an older host, which has none.
func (a *Auth) aiLimits() siterules.AI {
	p, ok := a.broker.(siteRuleSnapshots)
	if !ok {
		return siterules.Unlimited()
	}
	limits := siterules.AILimits(p.ReadSiteRulesSnapshot())
	if !limits.Unknown() {
		if off := limits.OwnKeysOff(); a.ownKeysOff.Swap(off) != off && off {
			go a.markSiteCopies(context.Background())
		}
	}
	return limits
}

// aiConflictLocked names the setting of the site's own that limits exclude:
// site_key, offer or "". A browser change that would cause one is refused; one
// caused by site.json suspends that setting until it is repaired.
func (a *Auth) aiConflictLocked(limits siterules.AI) string {
	if limits.Unknown() {
		return "rules_unavailable"
	}
	if key := a.keys.ModelViewLocked(); key != nil && limits.Off(key.Provider, false) != "" {
		return "site_key"
	}
	if !offerWithin(limits, a.onboardingLocked().AIAccount.Offer) {
		return "offer"
	}
	return ""
}

func (a *Auth) aiConflict() string {
	limits := a.aiLimits()
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.aiConflictLocked(limits)
}

// offerWithin: suggesting an API-key route asks the person for a key of their
// own, so it needs both rules.
func offerWithin(limits siterules.AI, offer string) bool {
	return offer == "all" || offer == "site_key" || limits.Off(offer, true) == ""
}

// checkAIChoice is the other direction: a site key (own false) or a suggested
// route that the applied rules exclude is not stored.
func checkAIChoice(limits siterules.AI, provider string, own bool) error {
	switch limits.Off(provider, own) {
	case "":
		return nil
	case siterules.RulesUnknown:
		return errSiteRulesUnavailable
	}
	return errAIRuleConflict
}

// checkAIRuleEdit refuses an edit that would strand the site key or the
// onboarding suggestion. Call with aiRulesMu held, so that neither can change
// before the broker publishes the edit. A conflict that is already there, from
// site.json, does not stop an unrelated edit.
func (a *Auth) checkAIRuleEdit(ctx context.Context, p SiteRulePolicy, edit siterules.Edit) (string, error) {
	if edit.ID != siterules.AIProviders && edit.ID != siterules.AIOwnKeys {
		return "", nil
	}
	state, err := p.ReadSiteRules(ctx)
	if err != nil {
		return "", err
	}
	return a.aiEditConflict(state, edit)
}

func (a *Auth) aiEditConflict(state siterules.AdminState, edit siterules.Edit) (string, error) {
	value, _, err := state.Preview(edit)
	if err != nil {
		return "", err
	}
	var before, after siterules.Snapshot
	for _, row := range state.Rows {
		fact := row.Fact
		before.Entries = append(before.Entries, fact)
		if fact.Key == edit.Key {
			fact.Value = value
		}
		after.Entries = append(after.Entries, fact)
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	conflict := a.aiConflictLocked(siterules.AILimits(after, nil))
	if conflict == a.aiConflictLocked(siterules.AILimits(before, nil)) {
		return "", nil
	}
	return conflict, nil
}

var aiConflictCodes = map[string]string{"site_key": "site_rule_strands_site_key", "offer": "site_rule_strands_onboarding"}

// markSiteCopies runs when this process first sees personal keys off, whether
// an administrator or site.json turned them off: each person with a recorded
// copy of the site's key has their daemon mark it, where Pi still holds exactly
// that copy. Copies given by earlier releases carry no mark and would otherwise
// be taken for personal keys. No key is sent, and only a person who could not
// be reached is a reason to ask again (WatchAIRules).
func (a *Auth) markSiteCopies(ctx context.Context) {
	if !a.marking.CompareAndSwap(false, true) {
		return
	}
	defer a.marking.Store(false)
	answered, missed := a.keys.MarkModelCopies(ctx, a.modelKeyGuard(""), a.keyRoute)
	a.unmarked.Store(missed > 0)
	if answered+missed > 0 {
		a.log.Info("site_ai_key_mark", "answered", answered, "not_reached", missed)
	}
}

// WatchAIRules notices a rule that site.json changed without anyone opening a
// page, and repeats a marking pass that missed somebody, less often.
func (a *Auth) WatchAIRules(ctx context.Context) {
	tick := time.NewTicker(time.Minute)
	defer tick.Stop()
	for n := 1; ; n++ {
		limits := a.aiLimits()
		if n%10 == 0 && limits.OwnKeysOff() && a.unmarked.Load() {
			a.markSiteCopies(ctx)
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}

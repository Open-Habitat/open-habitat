package provision

import (
	"encoding/json"

	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/subject"
)

const (
	OpSiteRulesList          = "site_rules_list"
	OpSiteRuleEdit           = "site_rule_edit"
	SiteRuleConflict Failure = "site_rule_conflict"
	SiteRuleDeclared Failure = "rule_declared_in_site"
	SiteRulesApply   Failure = "site_rules_apply_required"
)

func parseSiteRuleRequest(raw map[string]json.RawMessage, r Request) (Request, error) {
	if r.Version != 1 || r.Provider != "github" || r.ID != "0" {
		return Request{}, ErrInvalid
	}
	if r.Operation == OpSiteRulesList && len(raw) == 4 {
		return r, nil
	}
	if r.Operation != OpSiteRuleEdit || r.SiteRule == nil || !subject.Valid(r.Actor) || len(raw) != 6 {
		return Request{}, ErrInvalid
	}
	if _, err := siterules.DecodeWithOptional(raw["site_rule"], "value", "revision", "for", "id"); err != nil {
		return Request{}, ErrInvalid
	}
	if _, err := r.SiteRule.EffectiveValue(); err != nil {
		return Request{}, ErrInvalid
	}
	return r, nil
}

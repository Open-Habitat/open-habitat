//go:build linux

package host

import (
	"errors"
	"strings"

	"github.com/open-habitat/open-habitat/internal/provision"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

// An upgrade publishes no rules: it must leave what it found. Until host apply
// does, the installed rules are enforced as they were, but nobody can read or
// change them. Like the other warnings, this is outside readiness.
func siteRulesWarnings(sitePath string, err error) []Warning {
	if !errors.Is(err, siterules.ErrApplyRequired) {
		return nil
	}
	return []Warning{{"site_rules_apply_required", "This release's site rules are not published yet: the Rules settings page and admin rules list cannot read them. The rules already in force stay in force.", "Run " + strings.Replace(siterules.ApplyCommand, "/etc/open-habitat/site.json", sitePath, 1) + " and approve its plan."}}
}

// SiteRulesWarnings reports, for host check and after host upgrade, rules that
// wait for host apply.
func SiteRulesWarnings(sitePath string) []Warning {
	_, err := provision.InspectSiteRules()
	return siteRulesWarnings(sitePath, err)
}

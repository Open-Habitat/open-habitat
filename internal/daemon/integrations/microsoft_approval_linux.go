//go:build linux

package integrations

import (
	"net/http"
	"strings"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

// microsoftApprovalView is the agent's read-only view of what an
// administrator's approval would mean for one Microsoft level. The link and
// app ID come from the same table and integrationapps function the product's
// own sign-in and approval links use, never from a model's memory.
type microsoftApprovalView struct {
	SchemaVersion   int                   `json:"schema_version"`
	Provider        Provider              `json:"provider"`
	Level           Level                 `json:"level"`
	LevelName       string                `json:"level_name"`
	Possible        bool                  `json:"possible"`
	Reason          string                `json:"reason,omitempty"`
	Message         string                `json:"message,omitempty"`
	Allows          string                `json:"allows"`
	Unverified      string                `json:"unverified"`
	PersonalAccount string                `json:"personal_account"`
	Organisation    *microsoftApprovalOrg `json:"organisation,omitempty"`
	ClientID        string                `json:"client_id,omitempty"`
	ConsentURL      string                `json:"consent_url,omitempty"`
}

type microsoftApprovalOrg struct {
	TenantID string `json:"tenant_id"`
	Label    string `json:"label,omitempty"`
	Own      bool   `json:"own"`
}

// loginApproval answers the agent's read-only approval facts request. The
// query has only the level, an optional tenant and an optional account type;
// it never starts a sign-in or changes anything.
func (c *Catalog) loginApproval(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet || r.ContentLength > 0 || len(r.TransferEncoding) > 0 {
		fail(w, 400, "invalid_request")
		return
	}
	q := r.URL.Query()
	valid := func(values []string) bool { return len(values) == 1 && values[0] != "" }
	for key, values := range q {
		switch key {
		case "level":
			if !valid(values) {
				fail(w, 400, "invalid_request")
				return
			}
		case "tenant_id":
			if !valid(values) {
				fail(w, 400, "invalid_request")
				return
			}
		case "account_type":
			if !valid(values) {
				fail(w, 400, "invalid_request")
				return
			}
		default:
			fail(w, 400, "invalid_request")
			return
		}
	}
	if !valid(q["level"]) {
		fail(w, 400, "invalid_request")
		return
	}
	level := Level(q.Get("level"))
	if _, ok := integrationapps.MicrosoftLevelScopes[string(level)]; !ok {
		fail(w, 400, "invalid_request")
		return
	}
	tenant := ""
	if raw := q.Get("tenant_id"); raw != "" {
		canonical, ok := integrationapps.CanonicalTenant(raw)
		if !ok {
			fail(w, 400, "invalid_request")
			return
		}
		tenant = canonical
	}
	accountType := q.Get("account_type")
	if accountType == "" {
		accountType = "work"
	}
	if accountType != "work" && accountType != "personal" {
		fail(w, 400, "invalid_request")
		return
	}
	reply(w, c.microsoftApproval(level, tenant, accountType))
}

func (c *Catalog) microsoftApproval(level Level, tenant, accountType string) microsoftApprovalView {
	name := integrationapps.MicrosoftLevelNames[string(level)]
	if name == "" {
		name = string(level)
	}
	v := microsoftApprovalView{
		SchemaVersion:   1,
		Provider:        Microsoft,
		Level:           level,
		LevelName:       name,
		Allows:          integrationapps.MicrosoftLevelAbilities[string(level)],
		Unverified:      integrationapps.MicrosoftUnverified,
		PersonalAccount: integrationapps.MicrosoftPersonalAccount,
	}
	blocked := func(reason, message string) microsoftApprovalView {
		v.Possible = false
		v.Reason = reason
		v.Message = message
		return v
	}
	if accountType == "personal" {
		return blocked("personal_account", integrationapps.MicrosoftPersonalAccount)
	}
	if tenant != "" {
		// The organisation id is only accepted in its canonical lowercase
		// form by the same rule as the product's links.
		if canonical, ok := integrationapps.CanonicalTenant(tenant); ok {
			tenant = canonical
		}
	}
	// A site rule limits which levels Habitat may offer at all. Report it
	// before an absent app, because approving an app the site will not use
	// cannot help the person.
	limit := c.env.microsoftCeiling()
	if !limit.Allows(siterules.MicrosoftRead) {
		return blocked("site_rule", "The site's Microsoft 365 rule pauses Microsoft connections, so administrator approval cannot be used on this server. Ask the site's administrator about the rule.")
	}
	if !limit.Allows(siterules.MicrosoftLevel(level)) {
		return blocked("site_rule", "The site's Microsoft 365 rule does not allow the "+name+" level, so administrator approval for it cannot be used on this server. Choose a narrower level the site allows, or ask the site's administrator.")
	}
	var tools bool
	if e, ok := c.entry(Microsoft).(AppEntry); ok {
		tools = e.ToolsInstalled(c.env)
	} else {
		tools = (&microsoft{}).ToolsInstalled(c.env)
	}
	if !tools {
		return blocked("tool_unavailable", "Microsoft 365 sign-in is unavailable on this server because a required tool is not installed. Ask the server's administrator.")
	}
	offers := c.env.microsoftOffers()
	if tenant == "" {
		tenant = offers.defaultTenant(level)
	}
	app, ok := offers.cell(tenant, level)
	if !ok || tenant == "" {
		where := ""
		if tenant != "" {
			where = " for that organisation"
		}
		return blocked("application_missing", "This server has no Microsoft application for the "+name+" level"+where+", so no administrator can approve it. Ask the server's administrator to add that level, or choose a level the server offers.")
	}
	org := &microsoftApprovalOrg{TenantID: strings.ToLower(tenant)}
	for _, o := range offers.orgs {
		if o.TenantID == org.TenantID {
			org.Label = o.Label
			org.Own = o.Own
			break
		}
	}
	v.Possible = true
	v.Organisation = org
	v.ClientID = app.ClientID
	v.ConsentURL = integrationapps.MicrosoftConsentURL(org.TenantID, app.ClientID, string(level))
	return v
}

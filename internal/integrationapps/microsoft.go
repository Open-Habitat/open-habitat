package integrationapps

import (
	"bytes"
	"encoding/json"
	"errors"
	"strings"
)

// MicrosoftLevels are the Microsoft account levels in the catalog's order,
// each the level suffix of its sections ("full" is the bare section).
var MicrosoftLevels = []string{"full", "nosend", "drafts", "read"}

// MicrosoftSection is the single-tenant section of a level, "" for an
// unknown level.
func MicrosoftSection(level string) string {
	switch level {
	case "full":
		return "microsoft"
	case "nosend", "drafts", "read":
		return "microsoft_" + level
	}
	return ""
}

// MicrosoftRegistration is one Entra application as a sign-in uses it: the
// public client and the tenant whose authority it signs in at.
type MicrosoftRegistration struct {
	ClientID string `json:"client_id"`
	TenantID string `json:"tenant_id"`
}

// MicrosoftOperator is what root's file says about Microsoft: the usable
// sections, the allowed organisations of the shared applications, and the
// pinned tools. A broken entry is left out, as the daemon leaves it out.
type MicrosoftOperator struct {
	Sections map[string]MicrosoftRegistration
	Tenants  []Tenant
	Tools    map[string]string
}

// ParseMicrosoftOperator reads the Microsoft part of the operator file.
func ParseMicrosoftOperator(data []byte) (MicrosoftOperator, bool) {
	var entries map[string]json.RawMessage
	if strictDecode(data, &entries) != nil || entries == nil {
		return MicrosoftOperator{}, false
	}
	out := MicrosoftOperator{Sections: map[string]MicrosoftRegistration{}, Tools: map[string]string{}}
	for name, raw := range entries {
		switch {
		case name == "tools":
			var tools map[string]string
			if strictDecode(raw, &tools) == nil {
				for k, v := range tools {
					if v != "" && v[0] == '/' {
						out.Tools[k] = v
					}
				}
			}
		case name == TenantsKey:
			if tenants, ok := ReadTenants(raw); ok {
				out.Tenants = tenants
			}
		case ProviderOf(name) == "microsoft":
			var app MicrosoftRegistration
			if strictDecode(raw, &app) == nil && Usable(name, map[string]string{"client_id": app.ClientID, "tenant_id": app.TenantID}) {
				out.Sections[name] = app
			}
		}
	}
	return out, true
}

// Cell is the application an organisation (a lowercase tenant GUID) signs
// in with at level, as the daemon's table has it: the level's single-tenant
// section of that tenant, otherwise the level's shared application at the
// organisation's own authority when the organisation is on the allowed
// list. Nothing falls back to another organisation or level.
func (o MicrosoftOperator) Cell(tenant, level string) (MicrosoftRegistration, bool) {
	section := MicrosoftSection(level)
	if section == "" || !lowerGUID.MatchString(tenant) {
		return MicrosoftRegistration{}, false
	}
	if app, ok := o.Sections[section]; ok && strings.ToLower(app.TenantID) == tenant {
		return app, true
	}
	shared, ok := o.Sections[MicrosoftShared(section)]
	if !ok {
		return MicrosoftRegistration{}, false
	}
	for _, t := range o.Tenants {
		if t.ID == tenant {
			return MicrosoftRegistration{ClientID: shared.ClientID, TenantID: t.ID}, true
		}
	}
	return MicrosoftRegistration{}, false
}

// microsoftTeamsScopes are the Graph permissions the Teams area runs on.
var microsoftTeamsScopes = []string{"Team.ReadBasic.All", "Channel.ReadBasic.All", "Chat.Read", "ChannelMessage.Read.All", "ChatMessage.Send", "ChannelMessage.Send"}

// MicrosoftGranted normalizes a token's scopes to Graph's short names; a
// scope of another resource is not a Graph permission.
func MicrosoftGranted(scopes []string) map[string]bool {
	out := map[string]bool{}
	for _, s := range scopes {
		if short, ok := strings.CutPrefix(s, "https://graph.microsoft.com/"); ok {
			out[short] = true
		} else if s != "" && !strings.Contains(s, "/") {
			out[s] = true
		}
	}
	return out
}

// MicrosoftAllowed is the native server's --allowed-scopes for a grant:
// the server's own scopes the grant holds, a read scope where only that was
// granted, and the Teams scopes only with a Teams read scope. The server
// then offers no tool the grant cannot run.
func MicrosoftAllowed(granted map[string]bool) string {
	out := []string{"User.Read"}
	for _, s := range [][2]string{{"Mail.ReadWrite", "Mail.Read"}, {"Mail.Send", ""}, {"Calendars.ReadWrite", "Calendars.Read"}, {"Contacts.ReadWrite", "Contacts.Read"}, {"Files.ReadWrite.All", "Files.Read.All"}, {"Sites.ReadWrite.All", "Sites.Read.All"}} {
		if granted[s[0]] {
			out = append(out, s[0])
		} else if s[1] != "" && granted[s[1]] {
			out = append(out, s[1])
		}
	}
	if granted["Chat.Read"] || granted["ChannelMessage.Read.All"] {
		for _, s := range microsoftTeamsScopes {
			if granted[s] {
				out = append(out, s)
			}
		}
	}
	return strings.Join(out, " ")
}

func strictDecode(data []byte, v any) error {
	d := json.NewDecoder(bytes.NewReader(data))
	d.DisallowUnknownFields()
	if err := d.Decode(v); err != nil {
		return err
	}
	if d.More() {
		return errTrailing
	}
	return nil
}

var errTrailing = errors.New("trailing data")

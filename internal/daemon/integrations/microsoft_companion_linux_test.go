//go:build linux

package integrations

import (
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/msmcp"
)

// The secrets companion signs in and runs connections with the pure
// integrationapps and msmcp forms of the daemon's own rules; these pin them
// to the daemon's, so the two can never choose a different application,
// grant or tool set for the same configuration.

func operatorOf(cfg Config) integrationapps.MicrosoftOperator {
	o := integrationapps.MicrosoftOperator{Sections: map[string]integrationapps.MicrosoftRegistration{}, Tenants: cfg.MicrosoftTenants, Tools: cfg.Tools}
	single, shared := microsoftSections(cfg)
	for i, level := range integrationapps.MicrosoftLevels {
		section := integrationapps.MicrosoftSection(level)
		if usableMicrosoft(section, single[i]) {
			o.Sections[section] = integrationapps.MicrosoftRegistration{ClientID: single[i].ClientID, TenantID: single[i].TenantID}
		}
		if s := integrationapps.MicrosoftShared(section); usableMicrosoft(s, shared[i]) {
			o.Sections[s] = integrationapps.MicrosoftRegistration{ClientID: shared[i].ClientID, TenantID: shared[i].TenantID}
		}
	}
	return o
}

func TestCompanionCellIsTheDaemonsTable(t *testing.T) {
	plain := microsoftEnv(t)
	shared := sharedEnv(t)
	sharedOnly := sharedEnv(t)
	sharedOnly.Config.Microsoft = nil
	sharedOnly.Config.MicrosoftSharedRead = &MicrosoftApp{ClientID: "00000000-0000-0000-0000-000000000009", TenantID: testTenant}
	other := "00000000-0000-4000-8000-0000000000c9"
	for name, env := range map[string]Env{"single": plain, "shared": shared, "shared only": sharedOnly} {
		table, op := env.microsoftTable(), operatorOf(env.Config)
		for _, tenant := range []string{testTenant, clientOne, clientTwo, other} {
			for i, level := range integrationapps.MicrosoftLevels {
				want, has := table.cells[tenant][microsoftLevels[i]]
				got, ok := op.Cell(tenant, level)
				if ok != has || got.ClientID != want.ClientID || got.TenantID != want.TenantID {
					t.Errorf("%s %s %s: companion %+v %v, daemon %+v %v", name, tenant, level, got, ok, want, has)
				}
			}
		}
	}
}

func TestCompanionAllowedIsTheDaemons(t *testing.T) {
	for _, scopes := range []string{
		"User.Read",
		"openid profile offline_access User.Read Mail.Read",
		"https://graph.microsoft.com/User.Read https://graph.microsoft.com/Mail.ReadWrite Mail.Send Calendars.Read Contacts.ReadWrite",
		"User.Read Files.Read.All Sites.ReadWrite.All Files.ReadWrite.All",
		"User.Read ChatMessage.Send ChannelMessage.Send",
		"User.Read Chat.Read ChatMessage.Send Team.ReadBasic.All Channel.ReadBasic.All ChannelMessage.Read.All ChannelMessage.Send",
		"User.Read https://outlook.office.com/Mail.Send",
	} {
		f := strings.Fields(scopes)
		if got, want := integrationapps.MicrosoftAllowed(integrationapps.MicrosoftGranted(f)), microsoftAllowed(microsoftGranted(f)); got != want {
			t.Errorf("%q: companion %q, daemon %q", scopes, got, want)
		}
	}
}

// The companion enables exactly the daemon's tools that an area can reach,
// less those that take a host path, which under the companion would name
// its own files. (The daemon enables a few that no area offers.)
func TestCompanionToolsAreTheDaemons(t *testing.T) {
	var want []string
	for _, l := range [][]string{microsoftOutlookTools, microsoftFileTools, microsoftFileWriteTools, microsoftTeamsTools, microsoftTeamsSendTools} {
		for _, n := range l {
			reach := false
			for _, a := range msmcp.AreaNames() {
				reach = reach || msmcp.AreaTools(a)[n]
			}
			if reach && !slices.Contains(msmcp.HostPathTools, n) {
				want = append(want, n)
			}
		}
	}
	got := msmcp.HolderTools()
	slices.Sort(want)
	if !slices.Equal(got, want) {
		t.Fatalf("holder tools differ from the daemon's:\nholder %v\ndaemon %v", got, want)
	}
}

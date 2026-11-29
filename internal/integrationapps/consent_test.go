package integrationapps

import (
	"net/url"
	"slices"
	"strings"
	"testing"
)

// Every level reads Teams; only the full level sends, so the level without
// sending leaves out Teams sending as it leaves out Mail.Send.
func TestMicrosoftLevelTeamsScopes(t *testing.T) {
	read := strings.Fields(MicrosoftTeamsReadScopes)
	send := append(strings.Fields(MicrosoftTeamsSendScopes), "Mail.Send")
	for level, scopes := range MicrosoftLevelScopes {
		have := strings.Fields(scopes)
		for _, s := range read {
			if !slices.Contains(have, s) {
				t.Errorf("%s: missing %s", level, s)
			}
		}
		for _, s := range send {
			if slices.Contains(have, s) != (level == "full") {
				t.Errorf("%s: %s present = %v", level, s, !(level == "full"))
			}
		}
		// Editing or deleting messages, and member reads that need an
		// administrator, are never asked.
		for _, s := range []string{"Chat.ReadWrite", "ChannelMessage.ReadWrite", "ChatMember.Read", "Chat.ReadWrite.All"} {
			if slices.Contains(have, s) {
				t.Errorf("%s: asks %s", level, s)
			}
		}
	}
}

// A consent link without Teams names the level's other permissions exactly,
// and none of the Teams message ones.
func TestMicrosoftConsentURLWithoutTeams(t *testing.T) {
	scopesOf := func(link string) []string {
		u, err := url.Parse(link)
		if err != nil {
			t.Fatal(err)
		}
		return strings.Fields(u.Query().Get("scope"))
	}
	for _, level := range []string{"full", "nosend", "drafts", "read"} {
		with := scopesOf(MicrosoftConsentURL("tenant", "client", level))
		without := scopesOf(MicrosoftConsentURLOf("tenant", "client", level, false))
		messages := strings.Fields(MicrosoftTeamsReadScopes + " " + MicrosoftTeamsSendScopes)
		var want []string
		for _, s := range with {
			if !slices.Contains(messages, s) {
				want = append(want, s)
			}
		}
		if !slices.Equal(without, want) || len(want) == len(with) {
			t.Errorf("%s: without Teams %q, with %q", level, without, with)
		}
		if !slices.Contains(without, "Team.ReadBasic.All") || !slices.Contains(without, "Mail.Read") && !slices.Contains(without, "Mail.ReadWrite") {
			t.Errorf("%s: lost a permission that is not a Teams message one: %q", level, without)
		}
	}
}

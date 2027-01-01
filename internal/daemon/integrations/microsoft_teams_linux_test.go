//go:build linux

package integrations

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
)

const (
	teamsRead = "Team.ReadBasic.All Channel.ReadBasic.All Chat.Read ChannelMessage.Read.All"
	teamsFull = teamsRead + " ChatMessage.Send ChannelMessage.Send"
)

// Teams access is read from the grant: a send scope needs a read scope to be
// full, one read scope alone reads, and the names of teams alone (what every
// organisation consented to before Teams messages) reach nothing.
func TestMicrosoftTeamsAccessFromGrant(t *testing.T) {
	for scopes, want := range map[string]Access{
		teamsFull:                    AccessFull,
		"Chat.Read ChatMessage.Send": AccessFull,
		"ChannelMessage.Read.All ChannelMessage.Send": AccessFull,
		teamsRead:                                  AccessRead,
		"Chat.Read":                                AccessRead,
		"ChannelMessage.Read.All":                  AccessRead,
		"ChatMessage.Send ChannelMessage.Send":     AccessNone,
		"Team.ReadBasic.All Channel.ReadBasic.All": AccessNone,
		"Chat.ReadBasic":                           AccessNone,
	} {
		if got := microsoftRules.access("teams", microsoftGranted(strings.Fields(scopes))); got != want {
			t.Errorf("%q: %s, want %s", scopes, got, want)
		}
	}
}

// The level is what the other services' access amounts to whatever Teams
// is: a tenant that consented before Teams messages keeps its level, and a
// level with Teams granted is still that level.
func TestMicrosoftLevelIgnoresTeams(t *testing.T) {
	for level, scopes := range microsoftLevelScopes {
		for _, teams := range []string{"", integrationapps.MicrosoftTeamsReadScopes, integrationapps.MicrosoftTeamsReadScopes + " " + integrationapps.MicrosoftTeamsSendScopes} {
			granted := microsoftGranted(strings.Fields(scopes))
			for _, s := range strings.Fields(integrationapps.MicrosoftTeamsReadScopes + " " + integrationapps.MicrosoftTeamsSendScopes) {
				delete(granted, s)
			}
			for _, s := range strings.Fields(teams) {
				granted[s] = true
			}
			var services []Service
			for _, id := range (&microsoft{}).Services() {
				services = append(services, Service{ID: id, Access: microsoftRules.access(id, granted)})
			}
			if got := microsoftLevelOf(services); got != level {
				t.Errorf("%s with Teams %q: level %q", level, teams, got)
			}
		}
	}
	// Each level's own consent gives Teams what the level promises.
	for level, want := range map[Level]Access{LevelFull: AccessFull, LevelNoSend: AccessRead, LevelDrafts: AccessRead, LevelRead: AccessRead} {
		if got := microsoftRules.access("teams", microsoftGranted(strings.Fields(microsoftLevelScopes[level]))); got != want {
			t.Errorf("%s: Teams %s, want %s", level, got, want)
		}
	}
}

// The server's --allowed-scopes carry the Teams scopes the grant has, never
// a send scope without a read scope, and the registration check accepts
// exactly the scopes microsoftAllowed writes.
func TestMicrosoftAllowedTeams(t *testing.T) {
	for granted, want := range map[string]string{
		"User.Read " + teamsFull:                             "User.Read " + teamsFull,
		"User.Read Chat.Read":                                "User.Read Chat.Read",
		"User.Read ChatMessage.Send ChannelMessage.Send":     "User.Read",
		"User.Read Team.ReadBasic.All Channel.ReadBasic.All": "User.Read",
		"User.Read Chat.ReadWrite ChannelMessage.ReadWrite":  "User.Read",
	} {
		got := microsoftAllowed(microsoftGranted(strings.Fields(granted)))
		if got != want {
			t.Errorf("%q: allowed %q, want %q", granted, got, want)
		}
		if !microsoftAllowedValid(got) {
			t.Errorf("%q not valid", got)
		}
	}
	for _, s := range []string{"Chat.ReadWrite", "ChatMember.Read", "ChannelMessage.ReadWrite", "Chat.ReadWrite.All"} {
		if microsoftAllowedValid("User.Read " + s) {
			t.Errorf("%s accepted", s)
		}
	}
}

// The teams area is registered when the allowed scopes read Teams messages,
// for a connection without a mailbox only when its sign-in found its chats;
// the registration reads back as it was written, so nothing reshapes it.
func TestMicrosoftTeamsAreaRegistration(t *testing.T) {
	address := "person@example.test"
	for _, c := range []struct {
		allowed               string
		filesOnly, guestTeams bool
		want                  []string
	}{
		{"User.Read Mail.Read Files.Read.All", false, false, allAreas},
		{"User.Read Mail.Read Files.Read.All Chat.Read", false, false, append(slices.Clone(allAreas), "teams")},
		{"User.Read Mail.Read Files.Read.All Chat.Read ChatMessage.Send", false, false, append(slices.Clone(allAreas), "teams")},
		{"User.Read Mail.Read Files.Read.All ChannelMessage.Read.All", false, false, append(slices.Clone(allAreas), "teams")},
		{"User.Read Files.Read.All Chat.Read", true, false, []string{"files"}},
		{"User.Read Files.Read.All Chat.Read", true, true, []string{"files", "teams"}},
		{"User.Read Files.Read.All", true, true, []string{"files"}},
	} {
		env := microsoftEnv(t)
		if err := microsoftRegister(context.Background(), env, *env.Config.Microsoft, address, c.allowed, microsoftPin{username: address}, c.filesOnly, c.guestTeams); err != nil {
			t.Fatal(err)
		}
		if got := areasOf(t, env, address); !slices.Equal(got, c.want) {
			t.Errorf("%+v: areas %q", c, got)
		}
		n, err := microsoftReadNative(env, address)
		if err != nil || n.mcpReshape || n.mcpFilesOnly != c.filesOnly || n.mcpGuestTeams != (c.filesOnly && slices.Contains(c.want, "teams")) {
			t.Errorf("%+v: read back %+v %v", c, n, err)
		}
		b, err := microsoftBinding(env, address)
		if err != nil {
			t.Errorf("%+v: binding %v", c, err)
		}
		wantKey := ""
		if strings.Contains(c.allowed, "ChatMessage.Send") {
			wantKey = microsoftName(address, env.Config.Microsoft.TenantID)
		}
		if b.TeamsAccount != wantKey {
			t.Errorf("Teams signature key = %q, want %q", b.TeamsAccount, wantKey)
		}
	}
}

// Another entry under the teams name (a Teams server the person added
// themselves) is never replaced, and the account's other areas still
// register and read as current.
func TestMicrosoftForeignTeamsEntryKeepsTheOtherAreas(t *testing.T) {
	env := microsoftEnv(t)
	address := "person@example.test"
	if err := microsoftRegister(context.Background(), env, *env.Config.Microsoft, address, "User.Read Mail.Read Files.Read.All", microsoftPin{username: address}, false, false); err != nil {
		t.Fatal(err)
	}
	root, servers := readPiMCP(t, env)
	theirs := json.RawMessage(`{"command":"/usr/bin/their-teams"}`)
	servers["ms_teams"] = theirs
	root["mcpServers"], _ = json.Marshal(servers)
	data, _ := json.Marshal(root)
	if err := os.WriteFile(filepath.Join(env.Home, ".pi/agent/mcp.json"), data, 0600); err != nil {
		t.Fatal(err)
	}
	allowed := "User.Read Mail.Read Files.Read.All Chat.Read"
	if err := microsoftRegister(context.Background(), env, *env.Config.Microsoft, address, allowed, microsoftPin{username: address}, false, false); err != nil {
		t.Fatal(err)
	}
	_, servers = readPiMCP(t, env)
	if !sameJSON(servers["ms_teams"], theirs) || servers["ms-teams"] != nil || servers["ms-mail"] == nil {
		t.Fatalf("%v", servers)
	}
	if n, err := microsoftReadNative(env, address); err != nil || n.mcpReshape || n.mcpAllowed != allowed {
		t.Fatal("reshape loop", n, err)
	}
}

// An organisation whose administrator consents to Teams after its people
// connected brings their agents Teams at the next checks without a sign-in:
// the check reads the grant, alignment adds the Teams scopes and the area,
// and nothing else of the registration changes. A grant without Teams
// messages changes nothing.
func TestMicrosoftConsentToTeamsWidensWithoutSignIn(t *testing.T) {
	env := microsoftEnv(t)
	address, _ := mailboxSignIn(t, env, microsoftMailGrant+" Team.ReadBasic.All Channel.ReadBasic.All", inboxPresent, "")
	_, entry := registeredEntry(t, env, address)
	old := entry[microsoftAllowedEnv]
	if old == "" || strings.Contains(old, "Chat.Read") {
		t.Fatal(old)
	}
	m := &microsoft{}
	verify := func(scopes string) []Service {
		reply, _ := json.Marshal(microsoftProbeResult{State: "ok", Scopes: strings.Fields(scopes), ToolScopes: strings.Fields(scopes)})
		if err := os.WriteFile(filepath.Join(env.Home, "mcp-status-result"), reply, 0600); err != nil {
			t.Fatal(err)
		}
		services, _ := m.CheckGrant(context.Background(), env, address)
		return services
	}
	// Before the re-consent: Teams is not granted, the level stays full.
	services := verify(old + " Team.ReadBasic.All Channel.ReadBasic.All")
	if accessOf(services)["teams"] != AccessNone || m.Level(env, address, services) != LevelFull || m.Misaligned(env, address) {
		t.Fatal(accessOf(services), m.Level(env, address, services))
	}
	if strings.Contains(m.Skill(env, address).Body, "ms-teams") {
		t.Fatal("skill names Teams before it is granted")
	}
	// After it: the next check finds Teams, alignment registers it.
	services = verify(old + " " + teamsFull)
	if accessOf(services)["teams"] != AccessNone || m.Level(env, address, services) != LevelFull || !m.Misaligned(env, address) {
		t.Fatal(accessOf(services), m.Misaligned(env, address))
	}
	if err := m.Align(context.Background(), env, address, func() {}); err != nil {
		t.Fatal(err)
	}
	if got := areasOf(t, env, address); !slices.Equal(got, append(slices.Clone(allAreas), "teams")) || m.Misaligned(env, address) {
		t.Fatal(got)
	}
	_, entry = registeredEntry(t, env, address)
	if entry[microsoftAllowedEnv] != old+" "+teamsFull {
		t.Fatal(entry[microsoftAllowedEnv])
	}
	skill := m.Skill(env, address)
	if !slices.Contains(skill.Kinds, "teams") || !strings.Contains(skill.Body, "`ms-teams`") || !strings.Contains(skill.Body, "send-chat-message") {
		t.Fatal(skill.Kinds, skill.Body)
	}
	// A later check with the same grant changes nothing.
	verify(old + " " + teamsFull)
	if m.Misaligned(env, address) {
		t.Fatal("widened twice")
	}
}

// A read-only Teams grant tells the agent it cannot send and to propose
// the text instead; it never names the send tools as available.
func TestMicrosoftTeamsSkillReadOnly(t *testing.T) {
	env := microsoftEnv(t)
	address := "person@example.test"
	if err := microsoftRegister(context.Background(), env, *env.Config.Microsoft, address, "User.Read Mail.Read Files.Read.All "+teamsRead, microsoftPin{username: address}, false, false); err != nil {
		t.Fatal(err)
	}
	body := (&microsoft{}).Skill(env, address).Body
	if !strings.Contains(body, "`ms-teams`") || strings.Contains(body, "send-chat-message") || !strings.Contains(body, "Teams chats and channels: read only") {
		t.Fatal(body)
	}
}

// A sign-in without a mailbox asks once whether the account can read its
// chats there: yes registers the teams area beside the files, no or a
// grant without Teams leaves the files alone, and an answer that does not
// decide keeps what the connection had.
func TestMicrosoftGuestChatsProbe(t *testing.T) {
	for _, c := range []struct {
		name   string
		scope  string
		status int
		want   []string
		asked  int32
	}{
		{"chats readable", microsoftMailGrant + " " + teamsRead, 200, []string{"files", "teams"}, 1},
		{"chats refused", microsoftMailGrant + " " + teamsRead, 403, []string{"files"}, 1},
		{"no Teams grant", microsoftMailGrant, 200, []string{"files"}, 0},
		{"outage", microsoftMailGrant + " " + teamsRead, 503, []string{"files"}, 1},
	} {
		t.Run(c.name, func(t *testing.T) {
			env := microsoftEnv(t)
			m := syntheticMicrosoft(t, "person@example.test", "")
			microsoftGrantToken(t, m, c.scope, true)
			base := m.client.Transport
			var asked atomic.Int32
			m.client.Transport = dropboxTransport(func(r *http.Request) (*http.Response, error) {
				switch {
				case r.URL.Host == "graph.microsoft.com" && r.URL.Path == "/v1.0/me/mailFolders/inbox":
					return &http.Response{StatusCode: inboxGuest.status, Header: make(http.Header), Body: io.NopCloser(strings.NewReader(inboxGuest.body))}, nil
				case r.URL.Host == "graph.microsoft.com" && r.URL.Path == "/v1.0/me/chats":
					asked.Add(1)
					if r.Header.Get("Authorization") != "Bearer access-secret" {
						t.Error("probe without the sign-in's token")
					}
					body := `{"value":[{"id":"19:chat"}]}`
					if c.status != 200 {
						body = `{"error":{"code":"Forbidden","message":"synthetic"}}`
					}
					return &http.Response{StatusCode: c.status, Header: make(http.Header), Body: io.NopCloser(strings.NewReader(body))}, nil
				}
				return base.RoundTrip(r)
			})
			l := msLogin(t, m, env, "")
			defer l.Cancel()
			name, err := l.WaitWithPrompt(context.Background(), func(Prompt) error { return nil })
			if err != nil {
				t.Fatal(err)
			}
			if err := l.Commit(context.Background(), name); err != nil {
				t.Fatal(err)
			}
			if got := areasOf(t, env, name); !slices.Equal(got, c.want) || asked.Load() != c.asked {
				t.Fatal(got, asked.Load())
			}
			services, _ := checkWithGrant(t, env, name, c.scope)
			ids := serviceIDs(services)
			if slices.Contains(ids, "teams") != slices.Contains(c.want, "teams") || slices.Contains(ids, "mail") {
				t.Fatal(ids)
			}
		})
	}
}

// A widening found for one registration is never applied to another: a
// change of level between the check and the alignment leaves the new
// registration's scopes as its sign-in wrote them.
func TestMicrosoftStaleTeamsWideningIsDropped(t *testing.T) {
	env := microsoftEnv(t)
	address, _ := mailboxSignIn(t, env, microsoftMailGrant, inboxPresent, "")
	_, entry := registeredEntry(t, env, address)
	full := entry[microsoftAllowedEnv]
	m := &microsoft{}
	n, err := microsoftReadNative(env, address)
	if err != nil {
		t.Fatal(err)
	}
	m.noteGrant(address, n, microsoftGranted(strings.Fields(full+" "+teamsFull)), LevelFull)
	if m.widened(address, n) == "" {
		t.Fatal("no widening noted")
	}
	// The connection is registered again at the read level.
	read := "User.Read Mail.Read Calendars.Read Contacts.Read Files.Read.All Sites.Read.All"
	if err := microsoftRegister(context.Background(), env, MicrosoftApp{ClientID: n.mcpClient, TenantID: n.mcpTenant}, address, read, n.pin(address), false, false); err != nil {
		t.Fatal(err)
	}
	if m.Misaligned(env, address) {
		t.Fatal("stale widening seen as misaligned")
	}
	if err := m.Align(context.Background(), env, address, func() {}); err != nil {
		t.Fatal(err)
	}
	if _, entry := registeredEntry(t, env, address); entry[microsoftAllowedEnv] != read {
		t.Fatal(entry[microsoftAllowedEnv])
	}
}

// The agent's Teams text names only what the grant reaches: an organisation
// that consented to chats or to channels alone is not told of the other
// half's tools, and a send tool is named only with its own send scope. The
// reasons behind the rules are in every variant.
func TestMicrosoftTeamsSkillFollowsTheGrant(t *testing.T) {
	for _, c := range []struct {
		scopes        string
		names, leaves []string
	}{
		{teamsFull, []string{"`ms-teams`", "list-chats", "list-channel-message-replies", "get-chat-message", "get-channel-message", "send-chat-message", "send-channel-message", "reply-to-channel-message", "Taskfleet worker"}, []string{"does not cover", "cannot"}},
		{teamsRead, []string{"list-chats", "list-channel-messages", "cannot send Teams messages"}, []string{"send-chat-message", "send-channel-message", "does not cover"}},
		{"Chat.Read", []string{"list-chats", "get-chat-message", "does not cover channel messages", "cannot send Teams messages"}, []string{"channel-message", "list-joined-teams"}},
		{"Chat.Read ChatMessage.Send", []string{"send-chat-message"}, []string{"channel-message", "cannot"}},
		{teamsRead + " ChatMessage.Send", []string{"send-chat-message", "list-channel-messages", "cannot post in channels"}, []string{"send-channel-message", "cannot send Teams messages", "does not cover"}},
		{"Team.ReadBasic.All Channel.ReadBasic.All ChannelMessage.Read.All ChannelMessage.Send", []string{"list-channel-messages", "send-channel-message", "does not cover chats"}, []string{"list-chats", "get-chat-message", "send-chat-message", "cannot"}},
	} {
		text := microsoftTeamsSkill("person@example.test", 1, microsoftGranted(strings.Fields(c.scopes)))
		for _, s := range append(c.names, "at most once a day", "other people's writing", "~/cloud/microsoft-fetched/person@example.test/teams/") {
			if !strings.Contains(text, s) {
				t.Errorf("%q: text lacks %q", c.scopes, s)
			}
		}
		for _, s := range c.leaves {
			if strings.Contains(text, s) {
				t.Errorf("%q: text names %q", c.scopes, s)
			}
		}
		if strings.Contains(text, "\n") {
			t.Errorf("%q: more than one paragraph", c.scopes)
		}
	}
}

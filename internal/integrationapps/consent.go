package integrationapps

import (
	"net/url"
	"strings"
)

// The Graph permissions of the Microsoft levels' applications: what an
// administrator consents to for each level, and what a sign-in's grant is
// shown against. MicrosoftFilesScopes and MicrosoftOutlookScopes together
// with MicrosoftTeamsScopes, MicrosoftTeamsReadScopes and
// MicrosoftTeamsSendScopes are the full level.
const (
	MicrosoftFilesScopes   = "openid profile User.Read offline_access Files.ReadWrite.All Sites.ReadWrite.All"
	MicrosoftOutlookScopes = "User.Read Mail.ReadWrite Mail.Send Calendars.ReadWrite Contacts.ReadWrite"
	// MicrosoftTeamsScopes list the person's teams and channels by name,
	// which is how the agent finds a channel to read.
	MicrosoftTeamsScopes = "Team.ReadBasic.All Channel.ReadBasic.All"
	// MicrosoftTeamsReadScopes read the person's chats and the channel
	// messages of the teams they belong to, on every level: a level says
	// what may leave the account, not which services are visible.
	// ChannelMessage.Read.All always needs an administrator's consent.
	MicrosoftTeamsReadScopes = "Chat.Read ChannelMessage.Read.All"
	// MicrosoftTeamsSendScopes send into an existing chat and post or reply
	// in a channel, as the person. Only the full level has them: a Teams
	// message goes out in the person's name as mail does, so the level
	// without sending leaves out both.
	MicrosoftTeamsSendScopes = "ChatMessage.Send ChannelMessage.Send"
)

// microsoftTeamsMessageScopes are what a consent link leaves out when the
// administrator approves a level without Teams messages.
var microsoftTeamsMessageScopes = map[string]bool{}

func init() {
	for _, s := range strings.Fields(MicrosoftTeamsReadScopes + " " + MicrosoftTeamsSendScopes) {
		microsoftTeamsMessageScopes[s] = true
	}
}

// MicrosoftLevelScopes are the permissions each level's application has, by
// level name. nosend is the full level without Mail.Send, the one permission
// that sends mail. drafts sends nothing: mail is drafted, calendars and files
// only read, since an event sends invitations and a file grant can create a
// public sharing link. Every level reads Teams chats and channel messages;
// only the full level sends them.
var MicrosoftLevelScopes = map[string]string{
	"full":   MicrosoftFilesScopes + " " + MicrosoftOutlookScopes + " " + MicrosoftTeamsScopes + " " + MicrosoftTeamsReadScopes + " " + MicrosoftTeamsSendScopes,
	"nosend": "openid profile offline_access User.Read Files.ReadWrite.All Sites.ReadWrite.All Mail.ReadWrite Calendars.ReadWrite Contacts.ReadWrite " + MicrosoftTeamsScopes + " " + MicrosoftTeamsReadScopes,
	"drafts": "openid profile offline_access User.Read Files.Read.All Sites.Read.All Mail.ReadWrite Calendars.Read Contacts.Read " + MicrosoftTeamsScopes + " " + MicrosoftTeamsReadScopes,
	"read":   "openid profile offline_access User.Read Files.Read.All Sites.Read.All Mail.Read Calendars.Read Contacts.Read " + MicrosoftTeamsScopes + " " + MicrosoftTeamsReadScopes,
}

// MicrosoftLevelNames are the levels' names as the product shows them, for a
// message to an administrator.
var MicrosoftLevelNames = map[string]string{
	"full":   "Full",
	"nosend": "Everything but sending messages",
	"drafts": "Drafts, otherwise read only",
	"read":   "Read only",
}

// MicrosoftLevelAbilities describe each Microsoft level in plain words, from
// the same permission sets MicrosoftLevelScopes defines. They are what the
// agent's approval command gives, so the message an administrator receives
// says what the level actually allows rather than what a model remembers.
var MicrosoftLevelAbilities = map[string]string{
	"full":   "Agents can read and edit mail, calendar, contacts and files, read Teams messages, and send mail or Teams messages in the person's name. Every send asks the person for permission first; a calendar change still sends invitations and a file can be shared.",
	"nosend": "Agents can read and edit mail, calendar, contacts and files and read Teams messages, and can write mail drafts, but cannot send mail or Teams messages. A calendar change still sends invitations and a file can be shared.",
	"drafts": "Agents can read mail, Teams messages, calendar, contacts and files, organise mail and write mail drafts. Nothing leaves the account: no mail, Teams message, calendar invitation or sharing link.",
	"read":   "Agents can read mail, Teams messages, calendar, contacts and files, but cannot change or send anything.",
}

// MicrosoftUnverified is what Microsoft's “Unverified” mark means, as the
// product's own Microsoft setup guide explains it, in words the agent can
// pass to the person and the administrator.
const MicrosoftUnverified = "Microsoft shows “Unverified” when it has not verified the publisher's identity for the app. It does not say whether the app is safe. Before approving, check that the application ID in the message matches the link's client_id, or confirm the app with the site's operator; if the ID or the requested permissions do not match the chosen level, stop. After approval, Microsoft's page may warn about phishing and say “This is not the right page.” That is expected after this redirect. Close that page without sharing its address."

// MicrosoftPersonalAccount is why a personal Microsoft account cannot be
// approved: there is no organisation administrator to ask.
const MicrosoftPersonalAccount = "A personal Microsoft account (such as outlook.com, hotmail.com or live.com) cannot use this connection: the application exists only in the organisation's Microsoft Entra tenant, and a personal account has no organisation administrator to approve it. Sign in with a work or school account instead."

// MicrosoftSectionLevel is the level a Microsoft section's application
// serves, single-tenant or shared: microsoft and microsoft_shared are full.
func MicrosoftSectionLevel(section string) string {
	switch strings.TrimPrefix(strings.TrimPrefix(section, "microsoft"), "_shared") {
	case "":
		return "full"
	case "_nosend":
		return "nosend"
	case "_drafts":
		return "drafts"
	case "_read":
		return "read"
	}
	return ""
}

// MicrosoftConsentURL is the admin-consent link of a level's application in
// one organisation: that tenant's administrator approves the level's set of
// permissions for the application. The tenant is the organisation's GUID,
// so the link can only be approved there. An unknown level is the full one.
func MicrosoftConsentURL(tenant, client, level string) string {
	return MicrosoftConsentURLOf(tenant, client, level, true)
}

// MicrosoftConsentURLOf is MicrosoftConsentURL with or without the Teams
// message scopes. The v2 admin-consent endpoint grants exactly what the link
// names, so an organisation that will not let agents read Teams approves
// mail and files alone, and its people's cards show Teams as not approved.
func MicrosoftConsentURLOf(tenant, client, level string, teams bool) string {
	scopes, ok := MicrosoftLevelScopes[level]
	if !ok {
		scopes = MicrosoftLevelScopes["full"]
	}
	identity := map[string]bool{"openid": true, "profile": true, "email": true, "offline_access": true}
	var named []string
	seen := map[string]bool{}
	for _, s := range strings.Fields(scopes) {
		if !identity[s] && !seen[s] && (teams || !microsoftTeamsMessageScopes[s]) {
			named, seen[s] = append(named, s), true
		}
	}
	return "https://login.microsoftonline.com/" + url.PathEscape(tenant) + "/v2.0/adminconsent?" + url.Values{"client_id": {client}, "scope": {"openid profile offline_access " + strings.Join(named, " ")}, "redirect_uri": {"https://login.microsoftonline.com/common/oauth2/nativeclient"}}.Encode()
}

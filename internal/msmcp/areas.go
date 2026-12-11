// Package msmcp shares one native Microsoft MCP server among all of a
// person's conversations (ADR 0039). The person's daemon owns the single
// stdio child and serves it on a private Unix socket in the person's home;
// each Pi area entry runs a small relay (`open-habitat mcp-relay`) that
// copies its stdio to that socket. The daemon filters every listing and
// every call by the entry's area, so searching the files area never offers
// a mailbox-administration tool, and several accounts take turns in the one
// child slot instead of starting a second Microsoft process.
//
// Nothing here holds a credential or decides an account's permission level:
// the native server keeps its own token cache, and the daemon's resolver
// says which native configuration an account runs with.
package msmcp

import "slices"

// Area is one of the six topic areas an account's tools are divided into.
// A tool may sit in more than one area: download-bytes-to-file fetches mail
// attachments, files and Teams images, search-query searches files and Teams
// messages, and mailbox administration lists the folders and calendars it
// renames.
type Area struct {
	Name  string
	Tools []string
}

// Areas in the order the agent's text names them. A version bump of the
// pinned server that offers a tool in no area fails
// TestMicrosoftMCPToolsPinnedServer, so a new tool is placed deliberately.
var Areas = []Area{
	{"mail", []string{
		"list-mail-messages", "list-mail-folders", "list-mail-child-folders", "list-mail-folder-messages", "get-mail-message",
		"read-mail-text", "list-mail-attachments", "get-mail-attachment-content", "download-bytes-to-file", "create-draft-email",
		"create-reply-draft", "create-reply-all-draft", "create-forward-draft", "update-mail-message", "move-mail-message",
		"copy-mail-message", "delete-mail-message", "add-mail-attachment", "delete-mail-attachment",
		"create-mail-attachment-upload-session", "get-upload-url", "send-draft-message", "send-mail", "reply-mail-message",
		"reply-all-mail-message", "forward-mail-message", "get-mail-message-mime", "get-mail-tips", "list-mail-folder-messages-delta",
	}},
	{"calendar", []string{
		"list-calendars", "list-calendar-events", "get-calendar-event", "get-calendar-view", "list-specific-calendar-events",
		"get-specific-calendar-event", "get-specific-calendar-view", "list-calendar-event-instances", "get-schedule",
		"list-supported-time-zones", "create-calendar-event", "update-calendar-event", "delete-calendar-event",
		"create-specific-calendar-event", "update-specific-calendar-event", "delete-specific-calendar-event",
		"accept-calendar-event", "decline-calendar-event", "tentatively-accept-calendar-event", "cancel-calendar-event",
		"forward-calendar-event", "snooze-calendar-event-reminder", "dismiss-calendar-event-reminder",
		"add-calendar-event-attachment", "create-calendar-event-attachment-upload-session", "list-calendar-events-delta",
		"list-calendar-view-delta",
	}},
	{"contacts", []string{
		"list-outlook-contacts", "get-outlook-contact", "list-contact-folders", "list-contact-folder-child-folders",
		"list-contact-folder-contacts", "create-outlook-contact", "update-outlook-contact", "delete-outlook-contact",
		"create-contact-in-folder",
	}},
	{"files", []string{
		"search-query", "search-onedrive-files", "search-sharepoint-sites", "list-sharepoint-site-drives", "get-drive-root-item",
		"list-folder-files", "get-drive-item", "get-download-url", "download-bytes-to-file", "download-bytes",
		"upload-file-content", "create-upload-session", "create-onedrive-folder", "move-rename-onedrive-item",
		"copy-drive-item", "delete-onedrive-file", "share-drive-item", "create-drive-item-share-link",
	}},
	{"admin", []string{
		"list-mail-folders", "list-mail-child-folders", "create-mail-folder", "create-mail-child-folder", "update-mail-folder",
		"delete-mail-folder", "list-focused-inbox-overrides", "create-focused-inbox-override", "update-focused-inbox-override",
		"delete-focused-inbox-override", "list-calendars", "create-calendar", "update-calendar", "delete-calendar",
		"list-my-calendar-permissions", "create-my-calendar-permission", "update-my-calendar-permission",
		"delete-my-calendar-permission", "list-contact-folders", "list-contact-folder-child-folders", "create-contact-folder",
		"update-contact-folder", "delete-contact-folder", "create-contact-child-folder", "list-supported-languages",
	}},
	// Teams chats and the channel messages of the person's teams: find,
	// read and, with a send grant, send into an existing chat or channel.
	// Editing, deleting, reactions, pinning, creating chats and team
	// administration are left out: they change what others see, and
	// create-chat would let an agent start a conversation with anyone in
	// the directory.
	{"teams", []string{
		"search-query", "list-chats", "get-chat", "list-chat-members", "list-joined-teams", "get-team",
		"list-team-channels", "get-team-channel", "list-chat-messages", "get-chat-message", "list-pinned-chat-messages",
		"list-chat-message-hosted-contents", "list-channel-messages", "get-channel-message", "list-channel-message-replies",
		"list-channel-message-hosted-contents", "download-bytes-to-file", "send-chat-message", "send-channel-message",
		"reply-to-channel-message",
	}},
}

// SignIn are the pinned server's account tools. It offers them only when
// --enabled-tools names them, which the daemon's never does; sign-in belongs
// to Settings → Integrations, so no area offers them even if a later release
// lists them again, and Pi's entries also hide them.
var SignIn = []string{"login", "logout", "verify-login", "list-accounts", "select-account", "remove-account"}

// Guarded are the calls that need the person's approval: every exposed
// delete and sharing call, and those that reach another person at once
// (sending, replying, forwarding, cancelling a meeting). A browser
// conversation's Pi asks the person before each through Habitat's
// permission hook (internal/daemon/microsoft-permission.mjs, whose
// guardedTools must stay this set). The daemon makes such a call only for
// a relay that such a Pi started; from anywhere else, a Taskfleet worker
// included, it refuses the call before it reaches the native server, so a
// Pi that loads no hook cannot send without the question.
var Guarded = []string{
	"delete-mail-message", "delete-mail-attachment", "send-mail", "send-draft-message", "reply-mail-message",
	"reply-all-mail-message", "forward-mail-message", "delete-calendar-event", "delete-specific-calendar-event",
	"cancel-calendar-event", "forward-calendar-event", "delete-outlook-contact", "delete-mail-folder",
	"delete-focused-inbox-override", "delete-calendar", "create-my-calendar-permission",
	"update-my-calendar-permission", "delete-my-calendar-permission", "delete-contact-folder",
	"delete-onedrive-file", "share-drive-item", "create-drive-item-share-link",
	"send-chat-message", "send-channel-message", "reply-to-channel-message",
}

// HostPathTools read or write a path on the host the native server runs
// on. A holder outside the person's UID (ADR 0042) never runs them: there
// such a path is the holder's own state, and a file the person means
// travels as bounded bytes instead (TransferTool).
var HostPathTools = []string{"download-bytes-to-file", "upload-attachment-from-file"}

// TransferTool is the host-path tool a holder still offers, as a byte
// transfer through the person side: the held relay keeps the outputPath to
// itself and sends the call without it, the holder runs the native
// download-bytes in its place, and the relay, as the person, writes the
// returned bytes to the path. The holder never sees the path, and the
// person's file is written with the person's own authority, as the native
// server running in the person's account would have written it.
// upload-attachment-from-file has no such form: no area offers it (the
// native server enables it only with upload directories, which the daemon
// never sets), and uploads go through upload sessions and base64 tools.
const TransferTool = "download-bytes-to-file"

// MaxTransfer bounds the bytes one transfer writes. The native server
// returns them base64 in one message, which the slot bounds at 64 MiB.
const MaxTransfer = 32 << 20

// AreaTools is the set of an area's tool names, nil for an unknown area.
func AreaTools(name string) map[string]bool {
	for _, a := range Areas {
		if a.Name == name {
			out := make(map[string]bool, len(a.Tools))
			for _, t := range a.Tools {
				if !slices.Contains(SignIn, t) {
					out[t] = true
				}
			}
			return out
		}
	}
	return nil
}

// AreaNames lists the areas' names in order.
func AreaNames() []string {
	out := make([]string, len(Areas))
	for i, a := range Areas {
		out[i] = a.Name
	}
	return out
}

// HolderTools are the native tools a holder enables, sorted: every area's
// tools less the sign-in and host-path ones. The daemon's tests pin them to
// the list the person's own daemon enables.
func HolderTools() []string {
	seen := map[string]bool{}
	var out []string
	for _, a := range Areas {
		for _, t := range a.Tools {
			if !seen[t] && !slices.Contains(SignIn, t) && !slices.Contains(HostPathTools, t) {
				seen[t] = true
				out = append(out, t)
			}
		}
	}
	slices.Sort(out)
	return out
}

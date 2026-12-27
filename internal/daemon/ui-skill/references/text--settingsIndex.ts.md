# text/settingsIndex.ts

Generated from web/src/text/settingsIndex.ts; do not edit.

```tsx
import type { SettingsSection } from "../app/settingsIndex";
import type { Language } from "../i18n";

type Rows<S extends SettingsSection> = {
  [R in S["rows"][number] as R["id"]]: R extends { group: string }
    ? { label: string; desc: string; group: string }
    : { label: string; desc: string };
};

/** The names of every settings section and row in a language other than
 * Finnish. The Finnish ones are in app/settingsIndex.ts, which also owns the
 * ids and search synonyms; a section or row added there is a compile error
 * here, and in every further language's locales/<lang>/settingsIndex.ts,
 * until it is named. */
export type SettingsIndexNames = {
  [S in SettingsSection as S["id"]]: (S extends { intro: string }
    ? { label: string; intro: string }
    : { label: string }) & { rows: Rows<S> };
};

export const settingsIndexEnglish: SettingsIndexNames = {
  tili: {
    label: "Account",
    rows: {
      account: {
        label: "Profile and signing out",
        desc: "Your name and picture from GitHub. Sign out of this browser.",
      },
      "git-identity": {
        label: "Git identity",
        desc: "The author of commits. Saved in the global ~/.gitconfig file.",
      },
      "sign-in": {
        label: "Sign-in",
        desc: "Rename or remove passkeys, or add a new one.",
      },
      instructions: {
        label: "Agent instructions",
        desc: "The note the agent reads at the start of every conversation. Pi and Claude read the same file.",
      },
    },
  },
  laitteet: {
    label: "Devices",
    rows: {
      "device-link": {
        label: "Sign in on a phone",
        desc: "Show a code and open Habitat on another device without signing in to GitHub again.",
      },
      sessions: {
        label: "Signed-in devices",
        desc: "Browsers and phones where you are signed in. A device can be signed out.",
      },
    },
  },
  avaimet: {
    label: "Keys",
    intro:
      "The account's public SSH and age keys, which an administrator needs for access or secrets.",
    rows: {
      "account-keys": {
        label: "Account public keys",
        desc: "The public parts and fingerprints of the SSH and age keys. A missing key can be created for the account.",
      },
    },
  },
  vaaralliset: {
    label: "Risky features",
    intro:
      "Off by default. Each one lets something outside Habitat influence what your agent does.",
    rows: {
      "conversation-links": {
        label: "Conversation links",
        desc: "A link opens a new conversation in your workspace and writes a prepared message in the field.",
      },
    },
  },
  tekoaly: {
    label: "AI",
    intro:
      "The models your agents use, and the subscriptions or keys that provide them.",
    rows: {
      "default-model": {
        label: "Default model",
        desc: "The model and thinking level of new conversations.",
      },
      models: {
        label: "Models",
        desc: "Your own list of models and their default thinking levels.",
      },
      "agent-work": {
        label: "Agent's work",
        desc: "Thinking and tools in the conversation by default.",
      },
      chatgpt: {
        label: "ChatGPT subscription",
        group: "Subscriptions",
        desc: "Sign in with a ChatGPT subscription (Codex) to bring its models into the model picker.",
      },
      claude: {
        label: "Claude subscription",
        group: "Subscriptions",
        desc: "Sign in with a Claude subscription to bring its models into the model picker.",
      },
      "google-ai": {
        label: "Google AI Ultra plan",
        group: "Subscriptions",
        desc: "If Google AI Ultra is already connected, check its status or sign in again.",
      },
      "api-keys": {
        label: "API keys",
        group: "API keys",
        desc: "Your own key for a provider. Use is billed to the key's owner.",
      },
    },
  },
  tilannekatsaus: {
    label: "Recap",
    intro:
      "A short recap of where a conversation stands when you come back to it. It is saved in the conversation's history but does not enter the agent's memory.",
    rows: {
      "recap-automatic": {
        label: "Automatic recap",
        desc: "Make recaps automatically or turn automatic recaps off.",
      },
      "recap-delay": {
        label: "Quiet time before a recap",
        desc: "The card appears above the conversation by itself once the conversation has been quiet this long.",
      },
      "recap-model": {
        label: "Model",
        desc: "The model that makes the recap. Never a Fable or Opus model.",
      },
      "recap-level": {
        label: "Recap scope",
        group: "Scope",
        desc: "How much the recap reads and writes.",
      },
      "recap-messages": {
        label: "Messages read",
        group: "Scope",
        desc: "Your latest messages and the agent's replies.",
      },
      "recap-history": {
        label: "History read at most",
        group: "Scope",
        desc: "The oldest messages are left out when the limit is reached.",
      },
      "recap-message": {
        label: "At most from one message",
        group: "Scope",
        desc: "The beginning of a long message is read.",
      },
      "recap-turns": {
        label: "First recap at the earliest",
        group: "Scope",
        desc: "When the conversation has this many questions and answers.",
      },
      "recap-words": {
        label: "Recap length",
        group: "Scope",
        desc: "One or a few sentences about what was done.",
      },
      "recap-next": {
        label: "Next line",
        group: "Scope",
        desc: "One next step or obstacle.",
      },
      "recap-response": {
        label: "Response limit",
        group: "Scope",
        desc: "The model's response is cut here.",
      },
    },
  },
  sanelu: {
    label: "Dictation",
    rows: {
      "speech-key": {
        label: "Soniox key",
        desc: "Your own or the administrator's key, with which dictation writes your speech into the message field.",
      },
    },
  },
  kaytto: {
    label: "Usage",
    rows: {
      "site-api-own-use": {
        label: "Server services",
        desc: "Your own use of the server's services and the daily limit that applies to you.",
      },
    },
  },
  koodipalvelut: {
    label: "Code hosts",
    intro: "The services workspaces are cloned from and that agents push to.",
    rows: {
      github: {
        label: "GitHub",
        desc: "The sign-in with which workspaces are cloned and agents push.",
      },
      gitea: { label: "Gitea", desc: "An access token for your Gitea server." },
      gitlab: { label: "GitLab", desc: "An access token for a GitLab server." },
      workspaces: {
        label: "Imported workspaces",
        group: "Imported workspaces",
        desc: "Which service's credentials each workspace synchronizes with.",
      },
    },
  },
  tiedot: {
    label: "Data for agents",
    intro: "Email, calendars, contacts and files your agents may use.",
    rows: {
      google: { label: "Google", desc: "Gmail, Calendar, Contacts and Drive." },
      atlassian: {
        label: "Atlassian",
        desc: "Jira and Confluence for your agents to use.",
      },
      trello: {
        label: "Trello",
        desc: "Trello boards and cards for your agents to use.",
      },
      iprally: {
        label: "IPRally",
        desc: "Patent search with your own IPRally account for your agents.",
      },
      microsoft: {
        label: "Microsoft 365",
        desc: "Outlook, calendar, contacts, OneDrive and SharePoint.",
      },
      "protected-microsoft": {
        label: "Protected Microsoft connection",
        desc: "Decide what the agent may do in your Microsoft account.",
      },
      apple: {
        label: "Apple (iCloud)",
        desc: "iCloud Mail, Calendar and Contacts with an app-specific password.",
      },
      dropbox: {
        label: "Dropbox",
        desc: "Files are synchronized into your home directory.",
      },
      imap: {
        label: "Email (IMAP)",
        desc: "A mail server with a username and password.",
      },
      caldav: {
        label: "Calendar (CalDAV)",
        desc: "A calendar from elsewhere, for example Fastmail or Nextcloud.",
      },
      carddav: {
        label: "Contacts (CardDAV)",
        desc: "Contacts from elsewhere, for example Fastmail or Nextcloud.",
      },
      slack: {
        label: "Slack",
        desc: "Read-only access to Slack channels and messages.",
      },
      "web-search": {
        label: "Web search (Brave)",
        desc: "A search key for models without web search of their own.",
      },
    },
  },
  omatkoneet: {
    label: "Own machines",
    intro:
      "An agent can use your own computer over SSH through your own Tailscale network.",
    rows: {
      "own-machines-tailscale": {
        label: "Tailscale",
        desc: "Habitat's own device in your Tailscale network: connect or disconnect.",
      },
      "own-machines": {
        label: "Machines",
        desc: "The machines an agent can reach: add, renew access or remove.",
      },
    },
  },
  ulkoasu: {
    label: "Appearance",
    rows: {
      theme: {
        label: "Theme",
        desc: "System follows the device's setting. Applies to this browser.",
      },
      language: {
        label: "Language",
        desc: "The interface language. Applies to all your devices.",
      },
    },
  },
  aanet: {
    label: "Sounds",
    rows: {
      "attention-sound-on": {
        label: "Sounds",
        desc: "A short sound when the agent finishes or wants your attention. Off by default; applies to all your devices.",
      },
      "attention-sound-default": {
        label: "Sound",
        desc: "Ten sounds; the one you press plays and is chosen.",
      },
      "attention-sound-length": {
        label: "Sound length",
        desc: "Short or long, one choice for all sounds.",
      },
      "attention-sound-in-view": {
        label: "Conversation you are looking at",
        group: "When it plays",
        desc: "Quiet when the conversation is already in front of you, or play anyway.",
      },
      "attention-sound-night": {
        label: "Quiet at night",
        group: "When it plays",
        desc: "Quiet during your chosen hours by the device's local clock.",
      },
      "attention-sound-workspaces": {
        label: "Workspace sounds",
        group: "Workspace sounds",
        desc: "A different sound for each workspace, so you hear which one finished.",
      },
      "attention-sound-device": {
        label: "Sounds on this device",
        group: "On this device",
        desc: "Mutes this browser only.",
      },
      "attention-sound-volume": {
        label: "Volume",
        group: "On this device",
        desc: "This browser's volume and a test sound.",
      },
    },
  },
  editori: {
    label: "Editor",
    rows: {
      editor: {
        label: "Workspace editor",
        desc: "Always CodeMirror 6 on a phone.",
      },
    },
  },
  tila: {
    label: "Storage",
    rows: {
      usage: {
        label: "Usage",
        desc: "How much your home directory takes and how much space is left.",
      },
      trash: {
        label: "Trash",
        group: "Trash",
        desc: "Deleted workspaces that can be restored.",
      },
    },
  },
  kokeelliset: {
    label: "Experimental features",
    intro:
      "Unfinished features you can already try. The choices apply to all your devices.",
    rows: {
      "quick-model-choice": {
        label: "Quick model choice",
        desc: "Choose a model and its thinking level quickly, without a long list.",
      },
      multiplayer: {
        label: "Other people in a conversation",
        desc: "Invite another person on this server into your conversation with the agent.",
      },
      "subscription-usage": {
        label: "Subscription usage",
        desc: "See how much of your Claude subscription you’ve used.",
      },
      "conversation-handoff": {
        label: "Conversation handoff",
        desc: "Your agent can prepare the next phase in a fresh conversation in the same workspace.",
      },
      "microsoft-protected": {
        label: "Protected Microsoft connection",
        desc: "Sign in without the agent seeing it, and limit what the agent may do.",
      },
      "microsoft-folder-pin": {
        label: "Microsoft folder on the server",
        desc: "Keep one OneDrive or SharePoint folder on the server.",
      },
      "open-question-pages": {
        label: "Open question pages",
        desc: "Read the agent’s explanation and answer with a button or in your own words.",
      },
      "reply-display-hint": {
        label: "Show the agent which reply endings appeared",
        desc: "Your message can tell the agent how many recent reply endings were visible in this tab.",
      },
      "line-review": {
        label: "Review changes",
        desc: "Comment on lines in changed files.",
      },
      "internal-sharing": {
        label: "Sharing within the server",
        desc: "Share an output with selected people on the server.",
      },
      "following-shares": {
        label: "Shares that follow new versions",
        desc: "Selected people see your agent’s new version from the same share.",
      },
      "antigravity-conversations": {
        label: "Antigravity conversations",
        desc: "Try Antigravity in conversations.",
      },
      "site-rules": {
        label: "Rules settings page",
        desc: "Effective rules and where they come from, with editing for administrators.",
      },
      "site-text": {
        label: "Site rules",
        desc: "Opens the shared site rules editor for an administrator.",
      },
      "site-api-keys": {
        label: "Site API keys",
        desc: "Show the shared API key settings for a server administrator.",
      },
      "taskfleet-owner-pi": {
        label: "Private Pi trial",
        desc: "Try Pi in a separate conversation that only you can open.",
      },
      "worktree-cleanup-rule": {
        label: "Worktree cleanup rule",
        desc: "See worktree review dates and why checkouts stay.",
      },
      "explain-in-ordinary-use": {
        label: "Explanations in ordinary use",
        desc: "A control’s name grows into its explanation, and an explanation can be held in place.",
      },
      "agent-show": {
        label: "Agent can show places",
        desc: "Ask the agent to show the Browser or explain a button.",
      },
      "new-shell": {
        label: "New shell",
        desc: "Places in a narrow edge and a Workspaces page with what waits, the workspaces and one shared archive.",
      },
      "side-answer": {
        label: "Side answer",
        desc: "Ask one question beside running work; the answer appears above the message field.",
      },
    },
  },
  palvelin: {
    label: "Server",
    rows: {
      "server-name": {
        label: "Server name",
        desc: "Shown to everyone in the sidebar.",
      },
      "server-language": {
        label: "Default language",
        desc: "The language for people who have not chosen their own.",
      },
      "server-version": {
        label: "Version",
        desc: "The version now running on the server.",
      },
      "server-release": {
        label: "Server updates",
        desc: "Check for an Open Habitat release newer than the running version.",
      },
      "server-ai": {
        label: "AI on this server",
        desc: "Server location and the models offered during onboarding.",
      },
      "server-site-api-keys": {
        label: "Site API keys",
        desc: "Set shared API keys and the addresses where they can be used.",
      },
    },
  },
  palvelinintegraatiot: {
    label: "Integrations",
    rows: {
      "server-google": {
        label: "Google",
        desc: "Whether people can use the service on this server.",
      },
      "server-microsoft": {
        label: "Microsoft 365",
        desc: "Whether people can use the service on this server.",
      },
      "server-apple": {
        label: "Apple (iCloud)",
        desc: "Whether people can use the service on this server.",
      },
      "server-imap": {
        label: "Email (IMAP)",
        desc: "Whether people can use the service on this server.",
      },
      "server-caldav": {
        label: "Calendar (CalDAV)",
        desc: "Whether people can use the service on this server.",
      },
      "server-carddav": {
        label: "Contacts (CardDAV)",
        desc: "Whether people can use the service on this server.",
      },
      "server-dropbox": {
        label: "Dropbox",
        desc: "Whether people can use the service on this server.",
      },
      "server-brave": {
        label: "Brave (web search)",
        desc: "A shared search key for models without web search of their own.",
      },
    },
  },
  aiavain: {
    label: "AI key",
    rows: {
      "site-key": {
        label: "Site AI key",
        desc: "A key for people who have no subscription or key of their own.",
      },
      "site-key-copies": {
        label: "Already joined",
        desc: "People who joined before the key or received an earlier key.",
      },
    },
  },
  saneluavain: {
    label: "Dictation key",
    rows: {
      "site-speech-key": {
        label: "Shared Soniox key",
        desc: "Everyone without a key of their own dictates with this.",
      },
    },
  },
  kayttoonotto: {
    label: "Onboarding",
    rows: {
      "onboarding-route": {
        label: "Onboarding steps",
        desc: "What a new person goes through at their first sign-in.",
      },
      "onboarding-preview": {
        label: "The person's view",
        desc: "Onboarding as a new person sees it.",
      },
    },
  },
  kayttajat: {
    label: "Users and access",
    rows: {
      "access-add": {
        label: "Allow a GitHub account",
        desc: "Who may sign in to the server.",
      },
      "access-people": {
        label: "People",
        desc: "Joined, not yet signed in and removed people.",
      },
      "view-links-admin": {
        label: "Shared links",
        desc: "View links people have shared; remove one that is misused.",
      },
    },
  },
  saannot: {
    label: "Rules",
    rows: {
      "rule-ai-routes": {
        label: "AI services",
        desc: "Which subscriptions and API keys can be used in Habitat.",
      },
      "rule-own-keys": {
        label: "Personal API keys",
        desc: "Whether people can use their own keys, billed by use.",
      },
      "rule-microsoft": {
        label: "Microsoft 365 access limit",
        desc: "The highest Microsoft 365 level Habitat allows.",
      },
      "rule-google": {
        label: "Google access limit",
        desc: "Allow full or read-only Google access, or turn Google connections off.",
      },
      "rule-dropbox": {
        label: "Dropbox access limit",
        desc: "Read only covers the whole Dropbox without allowing changes. App folder only allows changes in that folder but no access to other folders.",
      },
      "rule-mail": {
        label: "Mail, calendar and contacts",
        desc: "Whether IMAP, CalDAV and CardDAV accounts, including iCloud, can be used in Habitat.",
      },
      "rule-server-browser": {
        label: "Server browser",
        desc: "Allow ordinary browser sessions, use disposable sessions, or turn the server browser off.",
      },
      "rule-own-machines": {
        label: "Own machines",
        desc: "Whether people can use Habitat’s Tailscale connection to reach their own machines.",
      },
      "rule-read-page": {
        label: "Page reader",
        desc: "Whether agents can use the separate tool that reads web pages.",
      },
      "rule-vscode": {
        label: "Workspace VS Code",
        desc: "Whether workspaces can open in the server’s VS Code. This does not affect the text editor.",
      },
      "rule-editor": {
        label: "Editor extensions",
        desc: "Which extensions the Habitat editor can load.",
      },
      "rule-schedules": {
        label: "Scheduled runs",
        desc: "The number of active schedules per person.",
      },
      "rule-links": {
        label: "Public links",
        desc: "How long public links to views and file offers can last.",
      },
      "rule-shared": {
        label: "Shared conversations",
        desc: "Whether people can invite others into a conversation, and whether they can give them full rights.",
      },
      "rule-experiments": {
        label: "Experimental features",
        desc: "Which experiments people can turn on for themselves.",
      },
      "rule-files": {
        label: "File offers",
        desc: "The largest total size of one file offer.",
      },
    },
  },
  keskustelut: {
    label: "Conversations",
    rows: {
      "live-limit-memory": {
        label: "Memory",
        desc: "The server's memory and how much the limits could use.",
      },
      "live-limit-default": {
        label: "Limit per person",
        desc: "How many conversations one person can have working at once.",
      },
      "live-limit-people": {
        label: "People",
        desc: "A limit of their own for a person.",
      },
    },
  },
  levy: {
    label: "Disk space",
    rows: {
      disk: { label: "Disk", desc: "The disk of the home directories." },
      "default-limit": {
        label: "Default limit",
        desc: "The limit for new users. Does not change existing ones.",
      },
      "user-limits": {
        label: "User limits",
        desc: "Each user's storage and limit.",
      },
    },
  },
};

/** Names by language. English is bundled; a further language registers its
 * own when its chunk loads, so the language is present before it is shown. */
export const settingsIndexNames: Partial<Record<Language, SettingsIndexNames>> =
  {
    en: settingsIndexEnglish,
    "en-US": settingsIndexEnglish,
    "en-GB": settingsIndexEnglish,
  };

/** Called by locales/<lang>/settingsIndex.ts and the pseudo-locale. */
export function settingsIndexLocale(
  language: Language,
  names: SettingsIndexNames,
): SettingsIndexNames {
  settingsIndexNames[language] = names;
  return names;
}

```

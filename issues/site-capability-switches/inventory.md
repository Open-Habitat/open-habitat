# Inventory: what a site administrator could control

Working material for `site-capability-switches`, round 2. It lists every
capability a site administrator could reasonably allow, limit or turn off, as
the product stands today, read from `internal/host/site.go` (site.json),
`internal/gateway/administration.go` and `server_ai.go` (browser
administration state), `internal/integrationapps` (`integrations.json`),
`internal/experimental/catalog.json`, `internal/secrets/messaging_*`,
`web/src/app/settingsIndex.ts` (the Settings list) and `docs/operations.md`.

Columns:

- **Today** — the control that exists: *none*, *site.json* (operator file,
  applied by `host apply`), *browser* (Palvelimen ylläpito, gateway or broker
  writes), *install* (the operator installs or omits a binary or profile),
  *person* (each person's own setting), *upstream* (the provider's own
  registration).
- **Off / Limited** — what the rule would mean.
- **People using it** — what happens to someone already using it (rule from
  design.md: off pauses, never deletes).
- **Enforce** — *daemon* (the person's daemon refuses), *gateway* (the gateway
  refuses), *broker* (root writes nothing), *hide* (only hidden; the person's
  shell can still do it), *upstream* (the provider refuses a token).
- **R1** — ✓ covered by round 1, ✗ missed.

Every enforcement here is a product rule, not a security boundary, unless it
says *gateway* or *upstream*: a person whose agent has a shell can run
installed tools by hand.

## 1. Connections people make (Tiedot agenteille, Koodipalvelut, Omat koneet)

| Capability | What it does | Today | Off | Limited | People using it | Enforce | R1 |
|---|---|---|---|---|---|---|---|
| Google | Gmail, Drive, Calendar, Contacts for the agent (gog, rclone) | browser/site: app section `google`; person picks Täysi / Vain luku | not offered | ceiling Vain luku | account pauses, tokens kept; above ceiling → *Vaihda taso…* | daemon; firm only by consent screen scopes (upstream) | ✗ |
| Microsoft 365 | OneDrive, SharePoint, mail, calendar, contacts, Teams (ms-365-mcp-server) | browser/site: one app section per level (`microsoft`, `_nosend`, `_drafts`, `_read`, shared mailbox variants) | not offered | ceiling full / nosend / drafts / read; shared mailbox reads on/off | above-ceiling account pauses; folder pin stops | daemon; firm by not registering higher levels (upstream) | ✓ ceiling, ✗ off, ✗ shared mailbox |
| Microsoft folder on server | One OneDrive/SharePoint folder synced to the server | experiment `microsoft-folder-pin` (person) | not offered | max size (fits storage quota) | sync stops, copy stays | daemon | ✗ |
| Dropbox | Dropbox files (rclone), levels Koko / Vain luku / App folder | browser/site: `dropbox`, `dropbox_app_folder` | not offered | ceiling read / app folder | pauses | daemon; upstream for app folder | ✗ |
| Apple (iCloud) | Mail, calendar, contacts via app password (IMAP/CalDAV/CardDAV) | none | not offered | — | pauses | daemon | ✗ (inside "mail" in R1 only implicitly) |
| IMAP mail | himalaya account | none (available after apply) | not offered | read-only (no send) | pauses | daemon | ✓ |
| CalDAV calendar | curl-based calendar | none | not offered | read-only | pauses | daemon | ✓ |
| CardDAV contacts | curl-based contacts | none | not offered | read-only | pauses | daemon | ✓ |
| Atlassian (Jira, Confluence) | remote MCP, levels read/write | none | not offered | ceiling read | pauses | daemon | ✗ |
| Trello | remote MCP | none | not offered | ceiling read | pauses | daemon | ✗ |
| IPRally | remote MCP patent search | experiment `iprally-connect` (person) | not offered | — | pauses | daemon | ✗ |
| Slack | user token, read-only ceiling, through iron-proxy | none (requires iron-proxy) | not offered | (already read-only) | token kept, reads stop | daemon | ✗ |
| Signal | linked device; read/send in chosen chats | install (signal-cli present, amd64) | not offered | read only, no send | link kept, adapter stops | daemon / secrets companion | ✗ |
| WhatsApp | linked device, same model | install | not offered | read only | same | daemon | ✗ |
| GitHub | `gh` sign-in, clone, publish | none (core) | — (core of the product) | limit orgs? no; *no publish* (no new repos) | — | hide (gh is native) | ✗ |
| Gitea | tea + token, person's own server | install (tea shipped) | not offered | allowed servers list | token kept, Koodipalvelut paused | daemon (connector refuses other hosts) | ✗ |
| GitLab | glab + token | install | not offered | allowed servers list (gitlab.com or own only) | same | daemon | ✗ |
| Own machines (Tailscale) | SSH to the person's own computer over their tailnet | none (binaries present) | not offered, node stops | max grant days (7/30/90, no "forever") | node stops, grant on the machine stays | daemon | ✓ off, ✗ max days |
| SSH config machines | machines from the person's `~/.ssh/config` | none | not offered | — | entries stay in the person's file | hide | ✗ |

## 2. AI (Tekoäly, AI-avain, Saneluavain)

| Capability | What it does | Today | Off | Limited | People using it | Enforce | R1 |
|---|---|---|---|---|---|---|---|
| AI providers | which providers people connect (OpenAI, Anthropic, Google, DeepSeek, Chinese routes) | browser: *Tekoäly palvelimella* region and model world only reorder | — | allow list | credentials kept; models leave pickers; turn on a removed model refused | daemon (Pi model list); firm only with egress policy | ✓ |
| Subscriptions | ChatGPT, Claude, Google AI Ultra sign-ins | none | per subscription | — | sign-in kept, models hidden | daemon | ✗ (inside providers) |
| Own API keys | person's keys filed in iron-proxy | none | "only the site key" | — | keys kept, unused | gateway (it files the key) | ✗ |
| Site AI key | administrator's key copied to people | browser: AI-avain (+ Jo liittyneet) | — | for whom (everyone / new only) | copies stay until withdrawn | gateway | ✗ (exists, belongs on the list) |
| Allowed models | specific model ids within a provider | none | — | allow list, default model | as providers | daemon | ✗ |
| Shared-conversation model | multiplayer key and models | site.json `multiplayer` | no block → off | model list | — | gateway | ✗ |
| Web search (Brave) | search key for models without their own | browser: Palvelinintegraatiot › Brave; person: own key | not offered | site key only | key kept | gateway/iron | ✗ |
| Speech / dictation (Soniox) | dictation in the composer | browser: Saneluavain; person: own key | not offered | site key only | key kept, mic button hidden | gateway (CSP + key) | ✗ |
| Background models | titles, recaps, worker models | person (Tilannekatsaus, Agentin työ) | — | which model the site pays for | — | daemon | ✗ |

## 3. What agents can do

| Capability | What it does | Today | Off | Limited | People using it | Enforce | R1 |
|---|---|---|---|---|---|---|---|
| `read_page` | headless read of a URL | none | tool answers "off" | — | next call refused | daemon (extension asks daemon) | ✓ |
| Server browser | person's own Chrome on the server, agents drive it | install (required on every host) | Selain panel hidden, agent browser refused | no sign-ins kept (ephemeral profile) | profile kept, browser stopped | daemon | ✗ |
| Terminal / shell | browser terminal and agent bash | none (core) | — (agents need a shell) | — | — | — | ✗ (listed: not a switch) |
| SSH login | interactive SSH into the account | site.json `identities.login_shell` | default nologin | per-person list | — | broker | ✗ |
| Taskfleet workers and helpers | spinoffs, worktree workers | none (core runtime) | not offered | max concurrent per person | running ones finish | hide (taskfleet is a native CLI); live limits bound memory | ✗ |
| Live conversations | concurrent agents per person | browser: Keskustelut (memory, per-person limit) | — | per person | — | daemon | ✗ (exists) |
| Scheduled runs | recurring agent runs | site.json `scheduled_runs.enabled`, `max_active` | no run starts | max active | schedules listed, not run | daemon | ✗ (named as sixth rule in design) |
| Scheduled wakes | agent wakes itself later in the same conversation | none | wake refused | max delay | pending wakes dropped? kept but not fired | daemon | ✗ |
| Containers | rootless podman | install (`containers` profile) | — | — | — | install | ✗ |
| Conversation links | agent opens another conversation / handoff | person (Vaaralliset toiminnot › Keskustelulinkit) | — | — | — | daemon | ✗ |
| Agent titles, handoff | small background tasks | experiments (person) | — | — | — | daemon | ✗ |

## 4. Sharing and showing

| Capability | What it does | Today | Off | Limited | People using it | Enforce | R1 |
|---|---|---|---|---|---|---|---|
| Views | agent HTML beside the conversation | site.json `views.origin_template` (+DNS) | no views | — | offers refused (`views_unavailable`) | daemon | ✗ |
| Public links | anyone with the link opens a view/offer | site.json `views.link_max_days` | removing pauses every link | max days | links pause, resume | gateway | ✗ |
| File offers | agent offers files to download | none | — | max size per offer (200 files / 512 MiB fixed) | — | daemon | ✗ |
| Internal sharing (planned) | share with named people on the server | — (`share-within-server`) | off | named / everyone | — | gateway | ✗ |
| Shared conversations | invite others into a conversation | site.json `multiplayer` + person experiment | no Kutsu | who may invite / be invited | participants removed, history kept | gateway | ✗ |

## 5. Editor, files, storage

| Capability | What it does | Today | Off | Limited | People using it | Enforce | R1 |
|---|---|---|---|---|---|---|---|
| Editor | code-server beside the conversation | site.json `profiles` + `editor.origin_template` | no editor | — | — | gateway | ✗ |
| Editor extensions | gallery or built-in only | site.json `editor.extensions` (gallery / builtin) | builtin | — | installed extensions not loaded, not deleted; next start | daemon (start flags) | ✗ |
| Attachments | files into a conversation | none | — | max size | — | daemon | ✗ |
| Storage | per-person quota | site.json + browser (Levytila) | — | default and per person | keep limits | kernel quota | ✗ (exists) |
| Trash | person's deleted workspaces | person | — | retention days | — | daemon | ✗ |

## 6. Experiments

`internal/experimental/catalog.json` carries `multiplayer`,
`workspace-header-c2a`, `iprally-connect`, `agent-titles`,
`conversation-handoff`, `server-update-bell`, `microsoft-folder-pin`,
`reply-display-hint`, all switched by each person under Kokeelliset
ominaisuudet. A site rule *Kokeilut* would say whether people see the section
at all, or which experiments are offered. Enforce: daemon (it already reads
the catalog). R1: ✗.

## Not rules

- `integrations.browser_setup` — governs who may write the app file, not what
  people may do; stays in Palvelinintegraatiot.
- Admission, administrators, teams, account names — who is on the server;
  Käyttäjät ja pääsy.
- Origins, TLS, sign-in, session lifetimes — installation.
- Tailscale `--no-logs-no-support` — a fix, not a switch (design.md 7).

## What round 1 missed

Round 1 covered five rules (mail accounts, own machines, Microsoft ceiling, AI
providers, `read_page`). Missed and shown in round 2: Google, Dropbox, Apple,
Atlassian, Trello, IPRally, Slack, Signal, WhatsApp, Gitea, GitLab, GitHub
publishing, own-machine grant length, subscriptions, own API keys, site AI
key, allowed models, web search, dictation, server browser, Taskfleet workers,
scheduled runs and wakes, views, public links, file offers, internal sharing,
shared conversations, editor and its extensions, attachments, SSH login,
experiments. Existing controls that sit elsewhere today (scheduled runs,
public link days, editor extensions, site keys, live limits, storage) appear
in Säännöt as rows that read the existing setting, with the file lock when
`site.json` declares them.

## Where Säännöt belongs

The Settings list has a *Palvelimen ylläpito* group (Palvelin,
Palvelinintegraatiot, AI-avain, Saneluavain, Käyttöönotto, Käyttäjät ja pääsy,
Keskustelut, Levytila). Säännöt goes there, after Käyttäjät ja pääsy: it is
about what admitted people may do. Rules whose value is an existing setting
(site keys, live limits, storage) link to their page instead of duplicating
the control.

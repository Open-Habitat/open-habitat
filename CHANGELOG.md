# Changelog

All notable changes to this project are documented in this file. Entries are
written for the people who run an Open Habitat server and the people who use
one.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Until 1.0, formats and interfaces may change in any release. Every release is
published on [GitHub Releases](https://github.com/Open-Habitat/open-habitat/releases),
where its notes also say which release it follows and which runtime archives
it carries. To upgrade, deliver the successor release and change only
`site.release`, as [Install and operate](docs/operations.md) describes.

<!-- oss-changelog:unreleased-start -->
## [Unreleased]

### Added

- In shared conversations the agent can now let people talk without answering every message. The person's message stays visible; a silent turn adds no reply, sound, Your turn alert or owner's decision card.
- Try **New while you were away** in Settings › Experimental features. When you return to your own conversation, a divider marks the new messages. If you left while scrolled up, you return to the same spot and can jump to the new messages. Reading progress stays in that browser tab.
- Sign in with a Google AI Ultra plan in Settings › AI, or with `agent google-login`, to use the Gemini models Hydrogen, Neon, Carbon and 3.5 Flash-Lite on the plan's allowance in the model picker. Google redirects the sign-in to an address your browser cannot open; copy it from the address bar and paste it back. Google ends the sign-in after 7 days, and Google may log and review requests on the plan.
- Start-page goals can suggest a model and thinking level for a new conversation. If the choice is unavailable, the conversation starts with a default model and shows one notice.
- Try **Microsoft connection in protected storage** in Settings › Experimental features. Settings › Integrations then labels each Microsoft connection that still keeps its sign-in in your home as not isolated, and moves one with a fresh Microsoft sign-in into your secrets companion, a separate server account your agents cannot reach. Every send, deletion and share on a moved connection is asked in the browser conversation. Its folder sync stops (synced files stay as ordinary files), agents fetch attachments and files to files of up to 32 MiB through Habitat's relay (the protected storage never sees the path), and the earlier sign-in may stay valid at Microsoft until you revoke it. Open conversations use the moved connection once restarted. The broker now starts a companion's Microsoft use socket for such a connection, and again at each start; no unit or operator step changes.
- A connection in protected storage whose sign-in may have been renewed just as the server stopped (the host went down, or the native Microsoft process crashed) is no longer used: Settings shows it as needing a fresh sign-in and offers Sign in again. The agents' personal-data skill now describes moved connections too.
- With the same experimental switch, `open-habitat agent microsoft-protected status`, `move` and `disconnect` do the same from the command line, also for an agent. The command prints a code; nothing runs until you enter it in Settings › Integrations › Confirm a command-line request and confirm the one operation it shows. A confirmation runs that operation once and ends with your session; the command never holds a session or token. On installations that require Cloudflare Access in front of the site, the command cannot reach it.
- Try **Web search key in protected storage** in Settings › Experimental features. Settings › Agent data then lets you store or replace your Brave Search key in your secrets companion, a separate server account your agents cannot reach; the key file in your home keeps only a placeholder, and a stored key is never shown again. `open-habitat agent web-search-protected status`, `key --secret-file -` and `disconnect` do the same from the command line after you confirm the printed code in Settings. In this release agents' web search does not use the protected key yet, so while it is in protected storage, search works only with models that search on their own. Prefer a newly issued Brave key: the old one may remain in backups. There is no operator step.
- If ChatGPT refuses a device-code sign-in because its security setting is off, the sign-in dialog now shows where to turn the setting on, with a picture of the ChatGPT page, and lets you try again in place. The dialog also says beforehand that the setting must be on.

### Changed

- The bundled Taskfleet is now 0.26.0. Workers started by Habitat agents use the target workspace's default model when the worker profile does not select one and the harness supports it. Unattended Pi workers started from managed workspace sessions can load project resources without a prompt when their source has no saved trust decision; saved decisions still take precedence.
- Archiving a conversation from the rail or its own page is now immediate: the row leaves at once and the notice appears with Restore, instead of waiting for the helper check and a question. The notice then names the helpers that went with the conversation and any scheduled wake that was cancelled, and stays until you close it. A scheduled wake is cancelled without asking; Restore in the notice brings the conversation and its wakes back, even before the server has confirmed the archive. Archiving several conversations in a row shows the newest one's notice. If the server refuses, the conversation returns with the reason.
- Row movement in the sidebar, messages between your conversations, scheduled runs and "Go back here" are now on for everyone and no longer appear in Settings › Experimental features. An administrator can still turn scheduled runs off for the whole server. Choices saved earlier are ignored.
- Experimental multiplayer now supports a server-held Anthropic key as an alternative to OpenAI. Set `multiplayer.provider` to match the key and configure the allowed models and default. Both providers support hosted web search without enabling access to stored responses or files or falling back to personal credentials.
- The agent runtime is Pi 1.9.0 (was 1.5.2), and the Microsoft integration uses MSAL Node 7.2.4. Runtime archives are rebuilt for both architectures.
- When all that remains is a scheduled wake, the conversation goes to Quiet by default. A verified live wait still holds it in Running; questions and explicit section choices still take precedence.
- Focused Go checks in separate worktrees can run concurrently; checks in the same worktree still serialize.
- Lay groundwork for isolating integration credentials: pin the iron-proxy runtime and let the secrets companion serve one API key through it to the person's own processes (not yet reachable from Settings), provision the companion's protected use directory, expose its readiness to authenticated callers, and let it hold a Microsoft send, delete or share call until the person's decision arrives through the gateway, which the conversation's permission question now shows. The release adds one unit template, `open-habitat-secrets-use@.socket`, which `host apply` and `host upgrade` install and the broker verifies; nothing starts it yet. Existing connections are unchanged and no provider uses the new path yet. Installations that install units themselves add the template (see the operator guide).
- The release archive now carries one more executable, `bin/iron-proxy`, with its licences under `licenses/iron-proxy/`, for both architectures. `host apply` and `host upgrade` install and authenticate it with the product; there is no operator step. A manually maintained installation keeps it beside `open-habitat` (see the operator guide). It is used by the secrets companion's API-key route, which is not yet reachable from Settings.

### Fixed

- Closing the conversation or workspace model picker now applies the selected model and thinking level without an extra confirmation.
- PDF previews render scanned pages that use JPEG 2000 or JBIG2 instead of showing black images.
- Switching conversations does less sidebar layout work when the current history is large.
- `agent section update` reports the effective section and warns when there is no verified wait or pending wake to keep a conversation in Running.
- An outstanding question escalated to a person no longer prompts an agent reminder to check the wait.
- While a sidebar conversation is briefly highlighted after it changes state, its time and other secondary text stay readable against the highlight.
- After you switch conversations with Alt+Arrow keys, what you type and send right away goes to the conversation you switched to. On a busy computer it could land in the previous conversation's draft, or be sent to that conversation.

<!-- oss-changelog:unreleased-end -->

## [0.1.13] - 2026-12-05

- A fresh installation configured for local sign-in lets the first owner set up a passkey from a one-time operator link without GitHub. Existing GitHub sign-in sites keep their sign-in method.
- First-login setup starts the agent preferences conversation when you choose Start, without showing the full message first. It works without a GitHub connection or an existing workspace.
- The phone sidebar gives workspace and conversation lists more room.

### Added

- Operators can revoke and replace a local owner without reinstalling. Browser commands can target frames within a tab.
- Operators can use `host sign-in-link` to issue a one-time link for local owner setup or recovery, and `host owner revoke` to end the owner's access without deleting their Linux account or home. Set `gateway.sign_in` to `local` for a new passkey site; `host check` rejects origins that cannot support passkeys.
- Before first sign-in, operators can assign an alternate Unix account name in `identities.account_names` if the intended name is already in use. Existing accounts are not renamed or adopted.
- Agents can attach local files to web forms with `agent browser upload` and replace text in rich-text editors with `agent browser type`.

### Changed

- Linked Git worktrees are grouped under their main repository instead of appearing as separate workspaces.
- The agent preferences conversation can correct an existing note as well as create one.

### Fixed

- Unexpected rendering failures offer a reload button. Larger histories no longer make conversation history or helper status unusable, and archived conversations no longer briefly reappear.
- The managed server browser suppresses Chrome's save, translation and other built-in prompts. `host check` reports the policy as `server_browser.chrome_policy`.
- Local passkeys survive an upgrade. Person-specific listeners wait for the account broker to be ready when services start or resume after maintenance.
- Archiving a conversation without helpers no longer opens the helper dialog just because helper status could not be read. Worker indicators also retain who is waiting, even with a long Taskfleet history.
- When the agent writes a file and reads it in the same batch of tool calls, the read no longer races ahead of the write.
- The server browser reports an existing screenshot or download filename before acting, rather than reporting an uncertain result afterward.

## [0.1.12] - 2026-12-03

- Onboarding and Settings prepare an editable message for a new conversation about the person's agent instructions instead of running a scripted form. Nothing is sent until the person sends it.
- File links open readable files outside workspaces in a read-only viewer. Links inside a workspace open in the editor, and filenames with spaces or non-ASCII letters work too.
- Upgrades from releases without secrets companion accounts no longer stop at the preservation check merely because the new release creates them.

### Changed

- Administrators can add a site instruction and hide individual note questions in the onboarding configuration.
- Upgrades and account removals no longer run at the same time. An upgrade that stops for recovery now reports why.
- Cards and notices use a consistent layout across the app, and warnings are easier to distinguish from ordinary notices.

### Fixed

- Schedules reflect changes immediately. Closing the file browser or a maximized terminal no longer jumps the conversation to the end.
- An agent messaging a stopped conversation gets a start failure in its first reply instead of leaving the message waiting without explanation. A conversation that repeatedly fails to start still cannot receive it.
- Rewind restores deleted files or reports how many paths it could not restore.
- Conversations keep a record of schedule changes the agent made, even when the command's output is not shown.
- The live turn timer stays visible beside a wide editor. In onboarding, the exit button no longer moves while Git settings load.
- Removing someone from an experimental multiplayer conversation no longer loses their pending request for the owner's approval.

## [0.1.11] - 2026-12-02

- Experimental: agents can schedule recurring runs. Schedules shows upcoming and past runs and lets you run, pause or delete a schedule.
- Raster images open in the editor and file browser, with fitted and full-size views.
- The server browser, unified model picker and replies to individual agent messages no longer need experimental switches.

### Added

- Experimental: connect an IPRally account for read-only patent search. Sign-in-based MCP connections show when access expires and whether it renews.
- Operators can serve public views from one fixed host using `views.link_origin`; existing public links redirect while they remain public.
- Agents can click a browser button or link by its exact label with `--text`, and can restrict the search to the topmost dialog with `--within dialog`.
- Operators can turn schedules off or set a per-person limit with `scheduled_runs.enabled` and `scheduled_runs.max_active`.
- The server creates a separate system account for each person's secrets service. The new accounts do not yet change where existing integration credentials are stored.

### Changed

- Conversation dates and times, wake chips, reading machines from SSH configuration, and attention sounds limited to the active device are now standard features.
- Small labels and inline controls use larger text.

### Fixed

- A network outage shows one steady notice; reconnects retry sooner after the network returns.
- A conversation whose agent never started can be closed if empty; an undelivered message is kept instead of silently discarded.
- Archiving an idle conversation stops its agent after Open Habitat finishes saving the turn, freeing a slot for other conversations.
- The first message no longer jumps when its date separator appears, and a worker's brief still appears as a card below the separator.

## [0.1.10] - 2026-12-01

- Microsoft connections can read Teams chats and channels. Sending requires Full access and confirmation each time. The Microsoft administrator must grant the new permissions before Teams appears.
- Microsoft connections support multiple Entra organizations. People choose an organization at sign-in; guest accounts without mailboxes can connect their files.
- Switching conversations is faster, especially when they contain many images.

### Added

- Settings › Risky features can allow links that open a new conversation with a prepared message.
- Experimental: the server browser opens in the side panel with the full Chrome window and popup controls.
- Experimental: choose a model from one list, see upcoming wakes on the conversation, and reply directly to a view or file offer.
- Agents can take over Taskfleet workers from a handoff with `agent run update`. Their progress and wake notifications then go to the conversation that took them over.
- Operators can manage the Microsoft organization allowlist in Settings or with `admin integrations tenants`, and get consent links with `admin integrations consent-link`. Removing an organization stops its connections on this server without deleting them.
- Agent CLI exports that support JSONL can stream it to standard output with `--output -`.

### Changed

- Offered views follow the current theme and can frame their own pages. The website and its documentation share Day and Night themes.
- Workspace actions now share one header. A waiting worker shows whom it is waiting for and what it asked.
- Users and access uses compact rows and one account-removal dialog. If an access change cannot be confirmed, the row offers a refresh before another change.
- Attention sounds have a lower tone. Composer actions switch to icons in narrow columns and no longer show hover help.
- The project website includes demos you can play on demand. Only one plays at a time.
- Microsoft 365 integration ships with `ms-365-mcp-server` 0.191.0.
- `agent file offer --json` reports persistence at `data.result.offer.persistence`, matching `agent view offer`. The agent guide explains how to retry with the same idempotency key and how to order a Taskfleet answer and subsequent wait.

### Deprecated

- `data.result.notice` in `agent file offer --json` remains an alias for the offer's agent ID and persistence through the 0.2 releases and is removed after them.

### Fixed

- Unavailable conversation history can recover, and checking an uncertain message waits for history before reporting delivery.
- Input-method composition keys no longer send, save, close or stop work. Dictation reports when the Soniox account runs out of credit.
- Browser commands accept positional selectors for clicks and typing and explain invalid arguments. Clicks use real pointer input so controls such as listbox options respond, and Chrome relaunches for updates when the server browser is idle.
- Agent follow-ups start the next turn if the previous one has already finished. Repeating the same message with its original idempotency key checks the outcome without sending it again.
- Setting a wake no longer moves a conversation to Quiet. A sidebar rename survives the conversation moving between sections, and opening another page closes the phone sidebar.
- Disconnecting a Microsoft account no longer lets an older refresh bring it back. Offered views give clearer errors when an embedded page cannot open.

## [0.1.9] - 2026-11-26

- Dictation starts faster and waits for the microphone to capture before saying it is listening, so it no longer drops the first word.
- HTML files offered by an agent open as rendered pages in the view sandbox, not as source text.
- `pbcopy` and `pbpaste` use the browser clipboard in the browser terminal.

### Added

- Experimental: conversation timestamps and messages between a person's agent conversations.

### Changed

- A wake disappears from the sidebar after it fires, and the conversation says that Habitat woke the agent.
- A blocked Google connection names the administrator to ask. The account menu's Sounds row takes less space.

## [0.1.8] - 2026-11-24

- Large offered views open again, both beside the conversation and in their own tabs.
- Sidebar rows with a workspace icon leave more room for the conversation title.

### Changed

- Sidebar rows no longer repeat the workspace name next to its icon. The icon, row description and tooltip still identify it.

### Fixed

- Single-file views of several megabytes no longer arrive truncated, which could leave them blank.

## [0.1.7] - 2026-11-24

- Upgrades announce the restart with a two-minute countdown by default. People see a banner, running agents get a warning, and turns cut by the restart resume afterwards.
- Attention sounds are off until enabled in Settings or the account menu, including for existing accounts that never chose.
- Administrators can schedule account removal from Users and access and see storage use by person.

### Added

- Operators can adjust or skip an upgrade countdown with `--lead-time` or `--immediate`. The first upgrade into 0.1.7 cannot announce itself; later upgrades can. Interrupted turns also resume after other graceful service restarts.
- Administrators can share a Brave search key for agent web search, and a person's own key takes precedence.
- Experimental: reply to a particular agent message, play attention sounds only on the active device, and list machines from SSH configuration.

### Changed

- Each person's daemon runs in their own systemd user slice, so its work counts against their limits.
- Dictation runs for up to two hours. The phone account menu opens as a bottom sheet.

### Fixed

- Background tabs honor attention sound changes made on another device. A clone waits for a concurrent project listing instead of failing.
- A view that cannot open its document offers a way to reopen it, including in nested frames.

## [0.1.6] - 2026-11-22

- Microsoft 365 tools keep working in a long conversation after a reconnect or token refresh.
- Attention sounds and agent instructions no longer need experimental switches.
- The adaptive sidebar keeps the selected workspace and focused conversation in sight by default.

### Changed

- Sounds can be chosen by workspace, with quiet hours based on the local clock and a status line that explains why sound is muted.
- Outputs and Agent access have a close button that takes you back, including on phones.

### Fixed

- Deleted Dropbox conflict winners no longer reappear after sync, and stopped or failed workers no longer keep a conversation under Running.
- Tailscale setup no longer overlaps the QR code and recognizes devices that are already connected.

## [0.1.5] - 2026-11-22

- At Full access, agents can upload, create folders, move, rename and copy files in OneDrive and SharePoint without library sync. Deleting and sharing still require confirmation.
- The experimental server browser has one bar for control and clipboard, supports paste as keystrokes, and lets you select and close popups.
- Outputs and Agent access can take you back to where you were.

### Added

- Agents can use the experimental signed-in server browser through native commands. Conversations show a Browser card and browser state in the sidebar.

### Changed

- The server browser runtime is required and installed with the product. A missing runtime reports an error instead of leaving a browser that never starts.
- Empty sidebar sections take one row. Earlier view and file offers show their date and time.

### Fixed

- Terminal selection buttons no longer cover the selected text. Upgrade previews no longer count conversation history as active work.

## [0.1.4] - 2026-11-21

- After its reply the agent can place its conversation in the sidebar's Your turn, Running or Quiet section; the person's own choice, questions, failures and running turns still take precedence.
- Twelve experimental features are now on for everyone: links in the terminal as URL cards, the storage breakdown, the background-work mark, the agent's scheduled wake, explain mode, per-turn changes, the context view with compaction, the agent resources view, Jira and Confluence, Trello, helpers, and the shared-items page, now called Outputs and listing private items too.
- Terminal: copy on select was removed; select and copy explicitly.
- Microsoft: each person has one shared Microsoft process with five topic areas instead of one per open conversation. Before deleting, sending or sharing a calendar, the agent asks for permission with a question that takes the composer's place.
- Microsoft relays use much less memory: each open conversation runs a small relay instead of a copy of the host binary.
- A Pi session line torn by an interrupted write is undone instead of being glued to the next entry, so the conversation stays readable.
- A message sent or steered while the conversation's status is being re-read is kept instead of lost.
- Text typed over a message whose delivery was uncertain is no longer cleared when that message turns out to have arrived.
- Upgrades reuse an unchanged runtime payload set from the previous release, which makes them much faster.
- A conversation reopens where you left it, and a Changes card appears under every turn that changed files.
- The editor opens previewable files in preview first and keeps workspace files out of browser caches.
- Your turn and Running can be filtered by workspace; only the workspace list scrolls in the sidebar.
- At a full disk quota, space can be freed without the agent, and a move that cannot be restored says so.
- A reply ends once and stays put; conversations a restart left untitled get their title; silent event streams reopen.
- Google personal accounts are documented in the admin guide and offered in the connect flow.
- On a window or phone too short for the sidebar's regions, the whole sidebar scrolls so every conversation and workspace stays reachable.
- Turning on explain mode on a workspace page no longer crashes the page when the Quiet section folds.
- Workspace icon suggestions offer your other workspaces' logos, image files in the workspace and images attached to the request.
- Experimental: multiplayer conversations: invite another person into a conversation, with participant messages, text-only turns, and a card that lets the owner see which participant turn started a process and stop it or leave it running.
- Experimental: an editor for the agent's instructions, in onboarding and Settings.
- Experimental: attention sounds. Choose a sound for when the agent needs you in Settings › Sounds, or per workspace, and mute them from the account menu.
- Operators: releases now include `bin/open-habitat-mcp-relay`; custom installers must keep it beside the real `open-habitat` executable, root-owned and mode 0755, and include it in package verification. `host apply` and `host upgrade` handle this automatically.


## [0.1.3] - 2026-11-16

- ⌘K opens a switcher that searches across all your conversations, backed by a per-person search index on the host.
- ⌥↑ / ⌥↓ move through every visible conversation in the sidebar, across sections.
- Connecting Atlassian (Jira, Confluence) works again: the sign-in follows Atlassian's server-specific return address, and a sign-in that cannot start fails within seconds instead of after five minutes. The dialog title now reads "Connect an account: <name>".
- The editor previews nested front matter and YAML files, and a repository start page as a page, with content checked by the host.
- Dictation can continue for up to an hour as a chain of sessions, with audible signals before the limit.
- The GitHub card's actions are visible, and disconnecting is confirmed in place.
- Deleting a single item from the trash is confirmed with two clicks instead of typing its name.
- The first message of a new conversation no longer flickers or jumps while the conversation is created.
- Restoring an archived conversation with damaged history names the real reason, the notice can be dismissed, and archive notices no longer follow you into other conversations.
- Terminal: selections are visible in every theme, ⌘C copies a selection on macOS, and copy confirmations were removed.
- Storage: stored data is named, worktrees are classified from their run ownership, and cleanup drafts open directly.
- The page reader keeps quote credits and tag lines, and agents can read and change the person's experimental features.
- `/`-commands that the browser supports run as browser actions; worker counts and header facts stay consistent; replies whose text preview ran out are kept in history; read replies stay in their sidebar section during background work.
- The editor (code-server) is updated to 4.145.2.

## [0.1.2] - 2026-11-14

- Taskfleet's Pi workers in workspaces under `~/src` no longer stop at Pi's trust question before they start; the repository's own skills and extensions load for them as they do for browser conversations.
- Connecting a Microsoft account no longer asks which folders to sync. Files are fetched when they are needed, so every site and library the account can reach is available to the agent.
- A new look: three themes (including a high-contrast theme), a new mark, and the mark as the agent's state indicator. Control and state boundaries meet WCAG 1.4.11 contrast.
- The worker view's header shows the worker's Git state, pull request, context use and model.
- The browser terminal keeps selections, scrolls its history smoothly, and can copy text and open addresses.
- The GitHub card can allow agents to change GitHub workflows. It is off until the person turns it on, and only the person can turn it on.
- A repository start page can start a complete authored goal with one press.
- Storage: an experimental breakdown of what uses space, with a request the agent can act on to free what is regenerable (Settings › Experimental features).
- The first turn of a busy conversation no longer stays in its loading state, a message sent while the agent is working shows up at once, and a page part that failed to load says so instead of staying empty.
- A turn cut by a server restart says the restart cut it, not the person.
- Automatic recaps have a reserved background slot and are scheduled even when the acknowledgement arrives after the conversation has settled.
- When Pi exits without being asked, the daemon records which kind of error it printed just before.
- `open-habitat agent` lists conversations with the titles shown in the sidebar.
- The restore-file prompt says that a restore replaces your own edits too.
- Operations: `runtime-release install` installs a runtime generation without a full host apply, test releases can reuse a content-cached runtime, and the host keeps `needrestart` from restarting Open Habitat services.

## [0.1.1] - 2026-11-14

The first release from this repository, following the earlier pilot
pre-releases. Its runtime archives are those of the last pilot pre-release.

- The conversation list no longer flickers. A conversation could jump back and forth between "Your turn" and "Running" while its status was being re-read; it now changes section only when its state really changes, in the sidebar, on the home page and in the return view alike.
- When a person's daemon refuses to start, the system journal now says which startup check refused (for example an unsupported Pi runtime version) beside `server_failed`, without paths or personal data, so an administrator can repair it.
- The agent knows what happens to the background work it starts: a new conversation or a closed browser does not stop it, a daemon restart or upgrade does, and work that must outlive the conversation belongs in a Taskfleet worker or a terminal session.
- Removing a Microsoft account no longer occasionally fails with an error when a sign-in to it had been abandoned just before.
- Stopping the daemon now waits for integration recovery, migration and sign-ins to finish instead of leaving them writing into the home after shutdown.

## [0.1.0] - 2026-11-13

Published without GitHub's release immutability and replaced by 0.1.1 with
the same content. Do not install it.

[0.1.13]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.13
[0.1.12]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.12
[0.1.11]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.11
[0.1.10]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.10
[0.1.9]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.9
[0.1.8]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.8
[0.1.7]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.7
[0.1.6]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.6
[0.1.5]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.5
[0.1.4]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.4
[0.1.3]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.3
[0.1.2]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.2
[0.1.1]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.1
[0.1.0]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.0

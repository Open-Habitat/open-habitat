# What a Habitat conversation lacks from Pi 1.10.0

**Suositus:** Aloittaisin toiminnosta **Jatka uutena keskusteluna tästä viestistä**.
Nyt voi palata taaksepäin ja jatkaa aiempaa haaraa, mutta vaihtoehtoja ei saa
kahdeksi rinnakkaiseksi keskusteluksi. Kopio ei tarkoita työtiedostojen kopiota.

Seuraavaksi tekisin kopion nykytilasta, koko keskustelun kulutusyhteenvedon,
aiempien omien viestien haun kirjoituskenttään ja laajennusten monirivisen
muokkausikkunan. Mallin vaihto, ajattelutaso, jonon purku, tiivistys ja
viestien kopiointi jo onnistuvat. Niille ei tarvita uusia komentoja pelkän
päätteen jäljittelemiseksi. `/reload` on jo työn alla. Valinnat ovat vielä auki.

## What counts

Snapshot: Habitat `d642a4da8`, personal Pi conversations, not a second Pi running
in the shell. **Supported** means the operation works directly. **Equivalent**
names another route to the result, not identical keys or wire calls. **Missing**
includes narrower gaps beside an equivalent. **N/A** is terminal machinery,
not a reason to dismiss a useful browser task. This is a source comparison,
not a live compatibility test of individual providers or third-party extensions.

Pi sources: the integrity-checked `@earendil-works/pi-coding-agent` tarball in
[the runtime lock](../../runtime/core/package-lock.json), package paths below.
The tables group related keys, not separate rows for platform aliases.

- **S** `docs/slash-commands.md`, including commands added by resources.
- **R** `docs/rpc-commands.md` and `dist/modes/rpc/rpc-mode.js` (command cases).
- **K** `docs/keybindings.md`, Actions; `docs/settings.md` for preferences.
- **U** `docs/extensions.md`, ExtensionCommandContext, Custom UI and Mode Behavior;
  `docs/rpc-extension-ui.md`, Limitations, Requests and Responses.

Habitat source key (paths below are relative to `web/src/` or `internal/daemon/`):

- **C** `app/composerBuiltins.ts`, `components/composer/Composer.tsx` (commandGroups, key handling), `commands_linux.go`.
- **P** `pi_rpc_linux.go` (launch, requestQueue, respondUI), `pi_events_linux.go`, `app/conversations.ts`, `app/ConversationActions.tsx`, `app/CapacityCard.tsx`.
- **M** `app/BrowserConversation.tsx`, `components/ComposerModelPicker.tsx`, `app/PiModels.tsx`, `pi_models_helper.mjs`, `app/PiCredentials.tsx`, `pi_credentials_helper.mjs`, `components/PiDeviceSignIn.tsx`, `app/integrations.ts`, `integrations/pi_oauth_linux.go`, `project_trust_linux.go`.
- **H** `app/HistoryView.tsx`, `app/searchJump.tsx`, `components/Switcher.tsx`, `components/Conversation.tsx`, `components/AgentTurn.tsx`, `app/ConversationArchiveFlow.tsx`, `conversation_name_linux.go`, `rewind_linux.go`, `components/Rewind.tsx`.
- **D** `components/ContextPage.tsx`, `app/contextUsage.ts`, `components/ContextRing.tsx`, `compaction_linux.go`, `bash_linux.go`, `pi_bash_linux.go`, `app/conversationEvents.ts`.

## Commands and session actions (S, R, K)

Pi's `get_commands` lists **resources**, not the terminal's built-ins. Habitat
adds two browser actions here: `/new` and `/compact`. A typed slash string is
not evidence of an operation. In particular, do not send a terminal-only
command to the model as a substitute for invoking it.

| Pi capability | Status in Habitat | For the missing part: user and implementation |
|---|---|---|
| `/settings` | Equivalent: Settings for models, appearance, agent work and connections. Missing general Pi preferences. M,H | Power users adjusting budgets, cache notices, tools, resources, network, shell or summary limits need selected native settings read/write and scope/restart hints. No general settings RPC; avoid a second settings store. |
| `/model`, `/thinking`, select and save defaults | Supported: conversation picker, model and thinking defaults. M | `set_model`, `set_thinking_level`; catalog and defaults via native helpers instead of `get_available_models`, `get_available_thinking_levels`. Not a promise of every provider. |
| `/scoped-models`, enable/clear matches, toggle provider, reorder, save; cycle model both ways or thinking | Missing. Direct picking remains available. M | Frequent switchers: `cycle_model`, `cycle_thinking_level` exist; reconcile actual choice and allowed catalog. No scope editor RPC; use native `enabledModels` for order and scope. |
| `/login`, `/logout`, copy sign-in link | Equivalent: subscription sign-in and device flow, add/replace/remove API keys. Missing generic provider login and removal of arbitrary Pi sign-ins. M | Users changing accounts: provider-specific native flows and explicit disconnect, not Habitat logout. Key removal leaves subscriptions. No general auth RPC. |
| `/llama` | Missing; catalog marks the extension terminal-only. C | Local model operators: router management needs its own integration or RPC-friendly extension; no router RPC. |
| `/new`, `/resume`, new/resume bindings | Supported new; equivalent workspace list, switcher and continue. P,H | Launch with a new ID or reopen the native session; no need to retarget a running controller with `new_session` or `switch_session`. |
| Resume picker path, sort, named-only | Equivalent: workspace grouping and title/message search. Missing Pi's exact toggles. H | People with many similarly named sessions: list controls and permitted path metadata, no Pi list RPC. |
| `/name`, rename and see name | Supported via title and rename. H,P | `set_session_name` for live Pi. |
| Delete in picker, including empty-query shortcut | Missing permanent individual history deletion. Equivalent for tidying: Archive/Restore; closing an empty conversation is separate. H,P | People clearing history need a recoverable native session removal flow with active-writer checks. No delete RPC. |
| `/session` | Equivalent: Context page, window, compaction, turn usage and cost. Missing Pi's whole-session totals. D | Budget-conscious users: project `get_session_stats` counts, tokens and cost; includes tool usage and summary generation. Don't sum a limited turn list or expose session paths. |
| `/tree`, tree binding, continuation | Equivalent: Go back here, inspect and resume an earlier continuation in the same session, optionally restore files. Missing whole-tree navigator. H | Branch-heavy users: `get_tree` or `get_entries` for reading, bounded projections for older branches. No navigate RPC; extend the existing rewind path or use `ctx.navigateTree` with file-state semantics made explicit. |
| Tree fold/unfold, segment jumps, labels/timestamps, default/no-tools/user/labeled/all filters and cycling | Missing. H | Researchers revisiting checkpoints: client tree controls; read labels via `get_tree`, write via extension `pi.setLabel`, no label RPC. |
| `/fork`, fork binding | Missing independent session from before an earlier user message. H,P | People trying another instruction: `get_fork_messages` and `fork(entryId)` return candidates then editable text. Keep original independently resumable; see below. |
| `/clone` | Missing independent copy at the current leaf. H,P | People comparing models or solutions: `clone` on a nonempty branch. Same ownership work as fork, no message selector. Neither a repository clone nor a helper run does this. |
| `/compact [instructions]` | Supported, including custom instructions and availability checks. C,D | Dedicated `compact` path, not just the general RPC allowlist. |
| `/import` | Missing ID- and directory-preserving JSONL import. P,H | Migrating users need native import, size/format, directory and ID collision checks. No import RPC; `switch_session` opens an existing file. |
| `/copy`, message/selection copy | Equivalent: Copy on a message, code or output and browser selection. H | No `get_last_assistant_text` needed for a visible reply. Tree selection depends on the missing tree. |
| `/export` HTML or JSONL | Missing native session download. H,P | People retaining an offline record: `export_html` creates a **server file**; add private temporary delivery and cleanup. No JSONL export RPC; need a consistent native snapshot, not `get_messages`. Warn about prompts, files and secrets. |
| `/share` | Missing Pi viewer upload. Habitat conversation links and shared work are not published snapshots. H,M | External collaborators: no share RPC. Would require reviewed export, destination credentials and explicit publication consent. Prefer local export. |
| `/bug` | Missing private Pi report preparation. P | Pi bug reporters need a reviewable, minimized diagnostic draft and deliberate handoff to Pi. No bug RPC. |
| `/trust` | Missing saved project decision UI. M | Project owners: show effective trust and allow native decisions. No trust RPC. Managed launches can use one-run `--approve` respecting explicit distrust; this does not save trust. |
| `/mcp` | Equivalent: Integrations for supported connections, sign-in and renewal. Missing generic server reconnect, enable/disable and tool exposure controls. M | Custom-server users: native MCP management bridge, scoped configuration and refresh. No general MCP management RPC. |
| `/reload` | **In progress** (`habitat-pi-reload`). C | Skill authors: no reload RPC. Extension command `ctx.reload()` when idle; warn about background jobs and refresh the menu. Not ranked again. |
| `/hotkeys`, rebind or disable actions | Missing consolidated active browser shortcut list and rebinding. C | Keyboard users: browser action map, help and conflict checks; no RPC. Pi's terminal `keybindings.json` cannot bind browser events. |
| `/changelog` | Missing Pi release notes in conversation. C | Upgraders: show packaged notes matched to the runtime version. No RPC. |
| `/quit`, exit, suspend, double clear/exit | N/A for terminal lifecycle. P | Browser close leaves work running. Stop a turn is `abort`; releasing a conversation under capacity pressure uses a separate stop route. Neither is shell job control. |
| Skills `/skill:name`, templates, extension commands and arguments | Supported via `/` catalog, aliases and `prompt` for RPC-compatible resources. Missing extension-defined argument completion. C,P | Extension users: `get_commands` gives metadata, not completion callbacks. Need a typed completion bridge; `steer` and `follow_up` expand skills/templates but cannot run extension commands. |

## Other RPC and keyboard actions (R, K)

| Pi capability | Status in Habitat | For the missing part: user and implementation |
|---|---|---|
| `prompt`, text/images, paste, newline, submit, Tab, file selection | Supported: composer, attachments, Shift+Enter, Enter, menu completion. C,P | Browser clipboard/file APIs replace platform-specific paste keys. |
| `get_state`, `get_messages` | Supported state read; equivalent live events and native paged history rather than a raw message dump. P,H | `get_entries` also includes pre-compaction and abandoned entries; see tree above. |
| Interrupt, `abort`, `steer`, `follow_up`, `clear_queue`, restore to editor | Supported: Stop/Escape, delivery choice while working, Alt+Enter for the other choice, restore queued text. C,P | Choosing when a message arrives differs from batching queued messages. |
| `set_steering_mode`, `set_follow_up_mode` | Missing all-at-once versus one-at-a-time controls. C,P | People stacking corrections: both RPCs exist. Add explicit settings and read back actual modes with `get_state`. |
| `set_auto_compaction` | Missing switch; context ring already reads the setting. D | Long-running users: wire this RPC and refresh the threshold display. Distinguish disabling automation from manual compaction. |
| `set_auto_retry`, `abort_retry` | Missing dedicated controls; retry events already flow. P,D | Users on unreliable providers: expose retry choice and cancel during backoff via these RPCs, distinct from stopping the turn. |
| `bash`, `abort_bash` | Supported: `!` runs in context, `!!` excludes output from model context, command stop. C,D | Separate command path, not an agent prompt. |
| Cursor by character/word/line/page, delete, undo, clear, copy, list up/down/page/confirm/cancel | Equivalent: browser text editing, selection, scrolling and menu keys. C | N/A for exact terminal control sequences and paging increments; not every list implements Pi's page-selection keys. |
| Previous/next prompt history at boundaries or directly | Missing composer recall. C,H | Repeat users: use existing own-message history and preserve the unsent draft. No dedicated history RPC; no new store needed for current-conversation recall. |
| Character jumps, kill to line edges, yank and rotate deleted text | Missing Pi editor operations. C | Keyboard power users: client-only editing commands and ephemeral deletion ring, no RPC. |
| External editor binding | N/A for launching the terminal's `$EDITOR`; missing draft round-trip. C | Long-prompt writers: expanded editor with explicit return to draft, no RPC. A workspace file editor alone does not edit the draft. |
| Fullscreen transcript page/half/line scroll, top/end, follow | Equivalent: browser scroll, load older history and To the latest. H | N/A for terminal alternate screen or exact line counts. |
| Transcript search, next/previous match, close; previous/next marked prompt | Equivalent: browser Find on rendered text; switcher searches messages and jumps to a hit. Missing direct marked-prompt jumps. H | Long-thread readers: client navigation over message anchors with paging, no Pi RPC. |
| Toggle thinking and tool output | Equivalent: Agent's work settings, expandable reasoning and tool rows. H | Missing paired Pi-style bulk shortcuts for keyboard readers; browser display state only, no RPC. |

## Extension UI (U)

The daemon's `pi_events_linux.go` switch on `q.Method` matters more than
whether Pi advertises UI support. `pi_rpc_linux.go:respondUI` sends replies;
`app/conversationEvents.ts` consumes `extension.visible`.

| Pi capability | Status in Habitat | For the missing part: user and implementation |
|---|---|---|
| `select`, `confirm`, `input`, answer or cancel | Supported as bounded questions, including specialized permissions/approvals. Missing full dialog presentation. | Extension users: preserve separate title, message, placeholder and timeout hints from existing RPC requests. Pi resolves timeouts itself; retire stale questions. |
| `editor` | Missing: falls through to unknown, not a prefilled multiline editor. | Plan and handoff authors: add a typed question, bounded prefill, edit, return `value` or cancel by request ID. RPC already exists. |
| `notify`, `setStatus`, `setWidget` string lines and clear | Equivalent: live text updates with keys/clear, not positioned widgets. Missing severity/placement fidelity. | Extension authors: carry notification type and widget placement from RPC if needed; keep content inert. |
| `setTitle` | Missing: recognized but not displayed as title. | Status extensions: RPC exists; use a temporary label, not a persistent rename. |
| `set_editor_text`, `pasteToEditor` | Missing: recognized update does not populate the draft. | Prompt generators: existing one-way RPC. Offer Insert/Replace without silently overwriting unsent text. RPC paste delegates to set, not actual clipboard paste. |
| `custom` screens/overlays, component widgets, custom tool/message renderers, editor component, terminal input and registered shortcuts | N/A as terminal components. | No RPC to run those renderers in a browser. Extension authors can supply text, ordinary commands or dialogs in RPC mode. |
| Working message/visibility/indicator, hidden-thinking label, header/footer, tool expansion getters/setters, editor getters, autocomplete providers, theme lookup/list/switch | N/A as terminal UI APIs. | RPC supplies no-ops, empty/default results or failure, not a live browser UI. Habitat controls its own chrome, editor and theme. |

## Five picks, in order

1. **Continue separately from this message.** Preserve both answers without moving the original conversation. Highest value for comparing approaches; substantial work.
2. **Duplicate at the latest reply.** Reuse the same session handling for a simpler action. Particularly useful before switching models; small incremental UI, not a small standalone change.
3. **Whole-session usage on Context.** Add Pi totals alongside recent turns. A bounded read, not another accounting system. Mark unavailable or zero recorded cost rather than implying free usage.
4. **Recall my previous prompt.** Start with this conversation, keep a way back to the draft and don't intercept ordinary multiline cursor movement. Mostly browser work.
5. **Answer multiline extension requests.** Unlike cosmetic terminal differences, a missing editor can prevent a workflow from finishing. Test prefill, edit, cancel and late replies.

**Why the first two belong together:** Pi's RPC handler uses `runtimeHost.fork`
for both actions. It changes the active session; `clone` returns cancellation
status, not a new conversation handle. Habitat launches a writer for a specific
session. Merely adding commands to `requestQueue` could leave the old conversation
showing the new one's events. Require an idle source, preserve source identity,
verify the resulting native session and open it separately, handling extension
vetoes and interrupted creation. Make clear that both may still edit the same
workspace. A useful acceptance test is to send different follow-ups, reopen both
and see each answer only in its own history.

These are candidates for selection, not scheduled work. I would defer public
sharing and import: both cross a data boundary that copying an answer does not.

# Toteutus: Sivuvastaus (26.12.2026)

## Repair: one Pi, one native sign-in

The opt-in is offered again. The owner asks via *Kysy sivussa* or `/sivu`;
closing the card leaves the original working. The side request now uses that
conversation's live model registry, with its own in-memory history excerpt and
read-only tool loop. No second Pi, copied transcript, credential alias or
write-back remains. Claude subscription answers from the recent discussion; it
cannot open files. The settings card explains this and the model is told to
say so briefly if the question needs a file. It refuses to use a different
Claude connection when dropping user settings would change the route.

The pinned Pi CLI and SDK now agree on the credential lock lifetime. Both
check the resolved store before making a change and replace it atomically under
the lock. A readable regular store owned by the account keeps working; when
next written it is installed with mode 0600. Habitat keeps Pi's output open
while it drains and overlapping stops send only one termination signal.
F4–F7 are covered by guarded and bounded ignore/grep reads, refusal of executable
credential or header values, and a check of the actual outgoing multiplayer
request. The main run retains its own web tools and policy.

### Evidence and remaining limit

- A native Pi kept its main request open while the side read and grep tools
  answered from finished context. Unknown acting tools were refused, the
  session bytes and PID did not change, a duplicate side request was refused,
  card close cancelled only the side request, and the original settled.
- The one-use fixture exercised a side and main call on one Pi store plus
  two independent consumers representing another Pi and a schedule. It
  rotated once despite side cancellation. Reconnection waiting on the same
  lock won; synchronous readers could not steal an 11-second-old active lock.
- In the bundled Pi, ordinary and side-started refreshes each survived an
  overlapping archive and normal close while the stub held its response for
  4.2 seconds after close began. These cases and the native side/multiplayer
  regressions passed three repeats. Hard-killing either Pi before the provider
  delivered the already-rotated token left the same complete but spent previous
  credential. At the atomic rename boundary the canonical file was entirely
  old before replacement and entirely new afterward. A hard kill before that
  boundary cannot guarantee a valid token, and may leave a private staging file.
  Daemon hard death uses the same direct-child policy for both ingress paths;
  the test kills the child rather than a deployed daemon unit.
- The real pinned Claude executable used one fictional OAuth sign-in through
  the bridge, with no side transcript or user/project hook, plugin, skill or
  MCP activation. The ordinary controls demonstrated that the configured
  commands and alternate project route really work. The side request sent no
  data to that alternate route. It capped the provider request at 4,096 output
  tokens. Native Claude OAuth **renewal** could not be redirected to a loopback
  issuer; durable rotation, concurrent native reconnect and provider behaviour
  require the maintainer's trial below. Admin-managed Claude policy still applies.
- Astra's finder and Fable's independent sign-in/shutdown review returned.
  Local checks confirmed and fixed pre-refresh destination validation, Claude
  route parity and output bounds, image results and duplicate termination.
  The verifier's remaining product concerns were checked against the real
  bundled Pi and native Claude fixtures. No review finding was filed separately.
- Web-fast passed 3,222 tests. Named Chromium side/settings checks passed
  19 cases (one historical withheld-only case skipped); Finnish/English
  screenshots were inspected at desktop and compact widths. The question and
  finish orderings passed three repeats at 4× CPU and 0–250 ms jitter. An earlier
  broad stress run also timed out in synthetic sign-in and the settings spec's
  30-second budget; the ordinary focused run passed those journeys. Contract
  and generated UI reference checks passed. The catalog reports no untranslated
  strings; unrelated translation staleness already on main was not reset.

### Maintainer trial: Claude OAuth renewal

Use a disposable native Claude subscription sign-in and opt in on a test
installation. Let a normal Claude turn remain active across a natural access
expiry, then ask beside it before requesting another main response. Ask about
a file not in the conversation as well: the side reply should say that it did
not read it. Close a side card during renewal. Confirm a fresh ordinary Claude
conversation and a scheduled run still work without reconnecting. Repeat with
a fresh sign-in completed while a side result is pending. Observe only success
or reconnection prompts and, if useful, the credential file's modification time;
do not copy or print any token. This worker did not run that live trial.

### Draft for Pi maintainers (not sent)

> Pi 1.11.0 uses proper-lockfile's default 10-second stale window in the
> synchronous auth-store reader, but the asynchronous OAuth writer uses 30
> seconds with a 15-second heartbeat. A reader arriving between those times
> can remove the writer's live lock. Give both paths one lifetime and one
> resolved lock identity. In the same critical section, replace the resolved
> credential file atomically instead of truncating it, including first writes
> through a native symlink. Validate that the destination is usable before
> invoking the refresh callback. We verified these cases with fictional
> one-use tokens and a real pinned CLI. Pi's existing shutdown drain protects
> refresh after cancellation; embedders should keep the output pipe open and
> avoid a second termination signal while that drain runs.

### Changelog

- Ask one question beside a running conversation without changing its history.
  The experiment is off by default; Claude subscription answers use the recent
  conversation without reading files. Pi sign-in updates no longer use an
  in-place write and get time to finish on ordinary shutdown.

## Withheld from v0.2.0

The catalogue marks the side answer `landed: false`. Settings shows it as unavailable without a switch; the CLI lists it as off and refuses to enable it. Saved switches stay on disk but cannot enable the browser UI or daemon route. There is no ask button, slash command or Explain target. The gateway treats the endpoint like any unknown conversation route. The daemon checks the release gate before calling the handler, and starting the withheld release does not sweep leftovers from an interrupted preview.

The regression sent a valid request with a persisted true switch and a running synthetic session. Before the fix I saw it fail: HTTP 200 and a marker written by the launched Pi. After the fix the same assertion requires HTTP 404 and no marker; the existing behavior tests then call the private handler directly and prove the same fixture can start Pi. A gateway test compares the reply with an unknown route; preferences tests exercise the saved-on projection and agent update refusal.

After rebasing onto main, the focused daemon tests, full gateway and CLI packages, contracts, web type checks and 3,100 web tests passed. The focused browser run passed six checks, including the authenticated gateway refusal and Settings without an enable switch; the remaining 15 preview cases were skipped. The lab journey passed at 1,440 and 390 px and confirmed that neither slash alias nor the Ask aside button appears during a running turn. Settings screenshots cover both widths in Finnish and English.

Limits: the wider daemon run timed out, and the repository-wide web check is blocked by the unrelated switcher lint finding `@altogether-helpful-rice`; lint on the touched web files passed. This change leaves F1–F7 open and does not verify a live installation. The issue stays in progress for the shared credential store and lock.

### Decisions for later review

- Use the existing `landed` field across gateway, daemon and browser. A default-off switch or site rule would still leave an opt-in path and would not reliably stop an old tab or a stored preference.
- Keep the implementation and call its private handler from Go tests. Adding a fixture override to a production router would create another route to an operation this release must not expose.
- Leave interrupted preview directories alone while the release gate is closed. Sweeping them would remove material that may hold a newly saved credential; this is not a recovery or migration procedure.
- Self-review the release boundary. Review first the admission before the handler, the gateway's unknown-route response, and the settings/CLI projections with a persisted true choice. Independent review of the landed change remains with the conductor.

- [ ] Independent review of the landed withdrawal.

Chosen direction 1, *Sivuvastaus*, of round 2 is implemented in three commits:
the decision record (`docs/decisions/adr-0055-side-answer.md`), the daemon and
contract (temporary copy, read-only Pi run, `POST /api/v1/conversations/{id}/side-answer`),
and the browser (button above the field, `/sivu` / `/aside`, answer card,
experiment switch and Explain cards). The switch is off by default; with it off
nothing changes and the route is absent.

## Review fixes (26.12.2026)

The independent review's seven findings are addressed on top of the side
answer. The first four are blockers removed at their cause:

1. **Pi package resolution and startup policy.** The side run now has a
   private agent directory inside the side answer's temporary directory
   (`PI_CODING_AGENT_DIR`), with only a minimal `settings.json`
   (`defaultProjectTrust: never`), a copy of the provider definitions
   (`models.json`, mode 0600) and a link to the person's Pi sign-in
   (`auth.json`). It does not copy the person's Pi settings, packages,
   extensions, skills, MCP servers or `claude-bridge.json`, and project trust
   is never granted, so `packageManager.resolve()` cannot install or run a
   package's scripts. The old `HOME=home` launch is gone from the side run's
   environment setup.
2. **Claude bridge policy and its state.** The side run's `CLAUDE_CONFIG_DIR`
   is an empty directory of its own inside the same temporary directory. It
   holds only a link to `.credentials.json` and a minimal `.claude.json`
   (`hasCompletedOnboarding: true`), with no `.claude/settings.json`, hooks,
   plugins or MCP configuration; the bridge's strict MCP default applies
   because its user config is absent. The side policy extension sets the
   bridge's carried turn-mode symbol to `webTools: false`, so the bridge gives
   Claude Code no native `WebSearch`/`WebFetch`. The bridge's session state
   under `PI_CODING_AGENT_DIR` and Claude's transcripts under
   `CLAUDE_CONFIG_DIR` both live in the temporary side-answer directory and
   are removed with it (finding 5). Sign-in links share the original file:
   Pi's auth store writes through the link under the lock that follows it; if
   a writer replaces the link with a regular file (Claude's atomic write), the
   daemon reconciles the changed file back to the original after the side
   process exits, only when the original still equals what was seeded (a
   newer original wins).
3. **Guarded reading tools.** A new side policy extension replaces Pi's
   built-in `read`, `grep`, `find` and `ls` with the product's own tools.
   Each resolves links first, refuses targets under `/proc`, `/sys` or `/dev`,
   and accepts only an ordinary file or directory; accepted files are opened
   with `O_NOFOLLOW` and checked again on the open descriptor. `grep` and
   `find` walk accepted files only and use no external tools. Reading
   `/proc/<pid>/fd/0`, a link to it, a FIFO or `/dev/null` is refused.
4. **Literal side-question field.** While asking aside, Composer treats the
   field as plain text: `!` shell mode is off, browser commands and skill
   aliases are not dispatched, completions that act are neither offered nor
   accepted, and the command/file list buttons are disabled. The text goes to
   the side question even when it begins with `!` or `/`.
6. **Crashed side process.** The answer is taken only from this invocation's
   `message_end` (stop/length) and settlement events; the temporary copy's
   previous assistant answer is never scanned. A process that exits without a
   new answer returns `503 side_answer_failed`.
7. **Draft on carry.** Carry appends the carried text after an unfinished
   draft (`appendLinkMessage`), separating them with a blank line, instead of
   replacing the draft.

### Proof of the review fixes

- New `TestSideAnswerCrashDoesNotReturnCopiedAnswer` copies a session with an
  earlier finished answer and a fake Pi that acknowledges the prompt and exits
  without a new answer; the route returns 503 and not the copied answer.
  **Seen failing without the repair** (the old `lastSideAnswer` scan returned
  the copied answer as 200).
- New `TestSideAnswerIsolationKeepsOnlySignInAndProvider` checks the side
  launch's environment and captured directory contents: only the minimal
  settings, copied models, linked Pi auth, linked Claude credentials and
  minimal Claude config are present; user packages/settings/hooks/plugins/MCP
  and bridge settings stay out; a Pi auth write through the link and a Claude
  credentials atomic replace both land in the originals; the side directory is
  removed. **Seen failing during the fix** when `p.close()` deleted the
  temporary directory before the Claude link reconciliation; its environment
  assertions are the same check that the old `HOME` agent directory cannot
  pass.
- The pinned Pi `TestSideAnswerNativeWhileOriginalRuns` now also asserts that
  a global Pi `packages` entry is not resolved (a fake `npm` marker stays
  absent), and that `read` of `/proc/<pid>/fd/0`, a link to it, a FIFO,
  `/dev/null`, and `grep` through the link are refused while `read`, `grep`,
  `find` and `ls` still work on fixture files. **Seen failing with the
  isolation environment removed**: the fake `npm` marker appeared; the
  guarded-tool assertions run in the same test against Pi's built-in tools
  only when the policy extension is replaced.
- New node test `internal/daemon/pi-device-test/side-answer-policy.test.mjs`
  runs the pinned Pi's Claude bridge with the side policy extension and the
  isolated `CLAUDE_CONFIG_DIR`; the fake Claude Code records empty
  `--tools=`, the isolated config directory, and no user hook marker. **Seen
  failing without the policy extension**: the patched bridge passes
  `--tools=WebSearch,WebFetch`.
- New Composer test `keeps the side question literal...` covers `!` and
  `/compact` as literal side questions with no shell/action run and no list;
  **seen failing against the previous Composer** (it showed shell mode and
  sent `!touch side-probe` through the shell). The side-answer browser spec
  adds a `!` question case and a draft-plus-carry case. The web
  unit/component suite (3058 tests) passes.
- Browser (`side-answer.spec.ts`, 2 workers): all 14 cases pass at 1440 and
  390 px, Finnish and English, including the two new cases; rerun after
  rebasing onto main and still 14 pass. The first browser run caught the new
  cases enabling both language and the experiment in one preferences write
  (the API takes one field at a time); they now send both writes and require
  each to succeed. Screenshots remain under
  `~/.local/state/oh-conductor/shots/proto-conversation-branch/` from the
  previous visual pass; this change only disables the field's command/file
  buttons while asking aside. The full daemon package was not run here; only
  the focused side-answer tests and the new policy test were run. A post-rebase
  whole-web suite run under concurrent taskfleet load failed five unrelated
  files on timeouts (for example `typeScale.test.ts`); the touched Composer
  file passes 79 tests and static/typecheck pass.
- Focused Go tests (`TestSideAnswer*` with `-race`, through
  `scripts/test-focused.sh --area go --go-package ./internal/daemon`) and the
  new node policy test pass; contracts validate.
- Web static (`biome check`) and typecheck pass. The full Vitest suite passed
  3058 tests before the last test-only change (the Playwright spec); after it,
  the touched Composer file passes 79 tests. A later whole-suite run under
  concurrent taskfleet load had four unrelated timeouts/failures
  (`HistoryView.test.tsx` beforeAll timeout, `FileViewer` markdown async,
  `useReadingPosition` stream wait, `finnishScan` timeout); they are not in
  files this change touches and are disclosed as such.

### Decisions for later review (review fixes)

| Choice | Alternative | Why |
| --- | --- | --- |
| Private agent directory inside the temporary side directory, minimal settings and copied `models.json` | Turn off configured packages/extensions one by one on the real agent dir | One boundary keeps package resolution, hooks, plugins, MCP, bridge config and transcripts out; nothing of the person's that acts is loaded. |
| Link sign-in files and reconcile a replaced link back after exit | Copy with 0600 only | Pi's lock follows the link and writes the original directly; reconciliation covers Claude's atomic replace; a newer original is never overwritten. |
| Product-owned guarded reading tools replacing Pi's built-ins via an extension | Hook that inspects paths before Pi's tools run | The hook cannot check the opened descriptor or stop `grep` walking into non-ordinary files; the owned tools resolve links, refuse procfs/sys/dev and check the open file. |
| Take the answer only from this invocation's events | Scan copy past a boundary | Events already carry `message_end` and `agent_settled`; no boundary bookkeeping in the copy is needed and a crash fails closed. |
| `PI_CODING_AGENT_DIR` + `CLAUDE_CONFIG_DIR` inside side directory for bridge models too | Drop bridge models from the experiment | The isolated environment and policy extension work for the bridge; every provider keeps working. |

### Review points first (review fixes)

1. `internal/daemon/side_answer_isolation_linux.go`: which files enter the
   isolated agent and Claude directories, link vs copy, and reconciliation
   conditions.
2. `internal/daemon/side-answer-extension.mjs`: path resolution, link and
   descriptor checks, `/proc` `/sys` `/dev` refusal, and the pure-JS glob/grep
   behavior; confirm it still replaces all four Pi built-ins under `--tools`.
3. `runSideAnswer` event handling: answer delivery on settlement vs crash and
   the `final` channel race; check abort/timeout paths do not leak the helper
   goroutine.
4. Composer literal mode and `appendLinkMessage` carry behavior in the browser.

## Follow-up: only the recent part (26.12.2026)

The side answer no longer reads the whole conversation. The daemon copies
what the session's own latest compaction left (its summary and entries from
`firstKeptEntryId`), then keeps whole turns from the end backwards up to
`sideAnswerHistoryTokens = 30000`, estimated from text at four characters per
token. A kept turn starts with its turn beginning and a kept tool call keeps
its result; old thinking and tool output are left out first, then older whole
turns. The copy carries no stored system prompt messages or compaction
`systemMessage`, and side Pi runs with `--no-context-files` and empty
`--system-prompt`/`--append-system-prompt` values, so neither personal nor
project `AGENTS.md`/`CLAUDE.md`, `SYSTEM.md` or `APPEND_SYSTEM.md`
instructions are loaded; only pinned Pi's own prompt, four read-only tool
declarations and the workspace path remain. When anything is left out, the prompt tells the run that the
older part is missing and can be read from files; the result adds
`"limited": true`, and the card shows one short line in every shipped
language that the answer is based on the latest part of the conversation.
The wait is now 3 minutes (gateway ceiling 200 s) instead of 60, because a
high thinking level on a slow model can take longer than a minute; closing the
card still aborts the run and removes the copy at once. ADR 0055 carries the
amendment and its reason.

### Proof of the bound and measurement

- New unit tests in `internal/daemon/side_answer_history_linux_test.go`:
  old thinking/tool output is dropped before older turns; older whole turns
  are dropped without leaving a mid-turn start; the latest compaction summary
  is kept and its old system prompt removed; a dangling tool call is removed;
  the omitted note appears only when history was left out; a context edit on a
  kept entry is preserved. The route test now checks `--no-context-files` and
  `"limited": false`, and the bound tests were seen failing when the budget was
  disabled (old full-copy behavior).
- Pinned Pi native test now also writes personal/project `AGENTS.md` and
  personal `APPEND_SYSTEM.md` markers; the side provider request contains none
  of them, while the fixture session still reaches it.
- **Measurement** (`OH_SIDE_ANSWER_MEASURE=1` with
  `TestSideAnswerLongHistoryMeasurement`, synthetic ~500,000-token session,
  2.30 MB source, 32 turns with large tool outputs and an early compaction,
  immediate fake provider): provider request estimated **~534,000 tokens /
  2,137,961 bytes before** and **~16,700 tokens / 66,966 bytes after**;
  system prompt plus tools **~7,200 tokens before** and **~1,300 tokens
  after**; time to first word **0.43–0.60 s before** and **0.37–0.48 s after**
  across two runs (from side-run launch, including copy, to the fake provider
  receiving the request; the fake answers immediately, so this measures
  loading and startup, not real model thinking). This is synthetic, not a
  model latency benchmark.
- Existing side-answer, gateway and contract checks rerun after the change.

### Decisions for later review (follow-up)

| Choice | Alternative | Why |
| --- | --- | --- |
| Keep the latest compaction's context and the newest whole turns within ~30,000 text-estimated tokens; omit old tool output and thinking first | Send the whole post-compaction context under a byte cap | A fresh session has no prompt cache, so hundred-thousand-token copies pay for the same history again and may miss the wait; text-based tokens mirror Pi's own estimate. |
| Strip stored system-message entries and launch with `--no-context-files` | Keep project/personal instructions and only shrink conversation history | Project instructions are per-conversation content, not needed to answer beside the work; the side run can read files. Measured system/tools fell from ~7,200 to ~1,300 tokens. |
| Return `limited` and show one short card line in every shipped language | Always show the line, or put it only in Explain | Only a bounded answer should say it rests on the latest part; the card is where the answer lives. |
| Raise the side-answer wait to 3 minutes (gateway ceiling 200 s) | Keep 60 s | A high-thinking slow model can take over a minute even with a small prompt; the person closes the card to cancel, so a longer wait costs nothing when abandoned. |

### Review points first (follow-up)

1. `planSideAnswerSelection` in `internal/daemon/side_answer_linux.go`:
   compaction boundary, whole-turn suffix selection, newest-first restoration
   of tool/thinking, and call/result sanitization.
2. `rewriteSideCompaction` / `rewriteSideEntry`: compaction summary root and
   rewritten parent chain; confirm no stored system prompt leaks from old
   sessions.
3. Side prompt `sideAnswerOmittedNote` and the `limited` wire field plus card
   line in all locales.

## What changed

- The daemon copies the conversation's active session branch, read-only, up to
  the last finished assistant answer (bounded to the recent part as above)
  into a private temporary directory
  (`~/.local/state/open-habitat/side-answers/side-<uuid>/`, 0700), and launches
  a separate pinned Pi on the copy using the conversation's model and level.
  The copy is never discovered as a conversation and never touches the
  original session or running Pi.
- The side run's allowlist is Pi's built-in `read`, `grep`, `find`, `ls`; it
  has no bash, MCP, project extensions/skills, Habitat companion tools or
  Taskfleet, and receives none of the original conversation's Habitat
  environment or process socket. Its provider infrastructure (Claude bridge and
  key-proxy route) is loaded only to reach the model.
- Limits: one run per conversation (409 `side_answer_busy`), 3 minutes
  (504 `side_answer_timeout`), 4,000-character question (400), 16 KiB returned
  answer, about 30,000 estimated tokens of recent history and a 32 MiB file
  safety bound (409 `side_answer_too_large`). The copy is removed on
  finish/failure, on closing or aborting the request (browser away or next
  message), and on daemon restart.
- The browser adds *Kysy sivussa* above the field while the turn runs,
  `/sivu` in Finnish and `/aside` in English (both accepted as aliases), the
  hint inside the field, the waiting/answer/failure card with the short
  limited line when older history was left out, *Vie viestikenttään*, close
  and reopen until the next message, and keeps
  the answer visible when the original finishes or asks its own question at
  1440 and 390 px. The shared-conversation participant view has no control and
  the guest socket has no route; the owner's shared conversation uses its
  existing shared inference route.
- Settings › Experimental has a `side-answer` switch; Explain cards cover the
  button, card, close, carry, retry, reopen, cancel and command in Finnish,
  English, Japanese, Simplified and Traditional Chinese, and state that it
  uses the conversation's model/level and the person's allowance beside the
  original. `CHANGELOG.md` [Unreleased] records the experiment.

## Proof

- **Experiment against pinned Pi 1.11.0** (`TestSideAnswerNativeWhileOriginalRuns`):
  original in its second turn blocked at the provider; copy up to the first
  finished answer; side run answered while the original's session file SHA-256
  and the original process start time/cmdline stayed unchanged and the
  provider call stayed pending. The side provider request listed exactly
  `read,grep,find,ls`; `read` returned the fixture file, while `write` and
  `bash` came back `Tool write not found` / `Tool bash not found` and created
  no files. Discovery still showed only the original session, and the copy was
  removed.
- **Claude bridge, from its code**: a copied session has a new Pi session id
  and no persisted bridge state, so the bridge's first call creates a fresh
  Claude Code session and imports the copied history into it; the original Pi
  session's bridge state and transcript are not reused or written. The live
  Claude subscription path was not exercised by an automated test.
- Focused Go tests: copy cutoff and active branch (original bytes unchanged),
  route/busy/off/validation, environment without Habitat/Taskfleet variables,
  cleanup of only own temporary directories, aborted request kills the run and
  removes the copy. Gateway package tests pass; contracts validate with 150
  schemas and 55 scenarios.
- Web focused checks: biome, typecheck and all 3057 Vitest assertions pass.
  Browser (`side-answer.spec.ts`): 12 cases pass at 1440 and 390 px, Finnish
  and English, covering off-by-default, asking/waiting/answer/carry/close/reopen/
  next message, failure keeping the question and retry, permission question
  while the answer is open, original finishing in viewport, the limited line,
  Explain mapping and screenshots; `settings-experimental.spec.ts` (5 cases)
  and the `multiplayer.spec.ts` participant test pass (no button; a
  participant's POST is refused). Screenshots and computed-style metrics are in
  `~/.local/state/oh-conductor/shots/proto-conversation-branch/`; measured
  card, closed, hint and ask-box widths/x and computed styles match the round's
  offline page at 1440 and 390 px, and the limited line is one 20 px line at
  390 px in Finnish and English.

## Limits and incomplete checks

- The full `internal/daemon` package test run was not completed here; only the
  focused side-answer tests (including the pinned Pi native test) were run.
- A live Claude subscription side answer was not run (no subscription spend);
  only the bridge code path was reasoned about.
- A live multiplayer/shared-owner side answer was not run; the
  `prepareMultiplayerPi` branch is unexercised by tests.
- Japanese/Chinese additions were AI-drafted and have not had native review.
- The follow-up measurement uses an immediate fake provider, not a live slow
  high-thinking model; the 3-minute wait is chosen from the small prompt and
  the ability to close the card, not from a live latency sample. The measurement
  test is opt-in via `OH_SIDE_ANSWER_MEASURE=1`.

## Decisions for later review

| Choice | Alternative | Why |
| --- | --- | --- |
| Copy the session file ourselves, active branch through last finished answer | Pi RPC `fork`/`clone` | The running session must not be changed or its identity replaced. |
| Request-scoped run and copy, removed on finish/abort/restart | Daemon registry of open side answers | Avoids a second store of temporary state with its own expiry; the HTTP request is the lifetime. |
| Read-only enforced by Pi's tool allowlist and minimal environment | Prompt-only instruction | Enforcement, not persuasion; tested with a provider asking to write and run a command. |
| Localized command names (`sivu` fi, `aside` en/others) plus both aliases | One fixed ASCII name | Follows the product's localized command names while keeping `/sivu` working everywhere. |
| Owner of a shared conversation may ask, participant may not; owner path uses shared inference | Exclude all shared conversations | Keeps the person's own conversation feature and the shared quota/model beside the original; participant view stays unchanged. |

## Review points for the conductor

1. Start with `internal/daemon/side_answer_linux.go`: active-branch cutoff,
   copy bounds/cleanup, and cancellation of the child on request abort.
2. Check the multiplayer owner branch (`prepareMultiplayerPi`) and live Claude
   bridge behaviour against the reasoning above; neither has live evidence.
3. Check `web/src/app/BrowserConversation.tsx` side state lifetime (close,
   reopen, next message, pagehide/unmount, explanation card mapping) and the
   shared participant view.
4. Native speakers may want to review the ja/zh-CN/zh-TW side-answer and
   Explain strings.

- [ ] Independent external review by the conductor on the landed change (the
  brief leaves this unticked for tonight's review; fixes come as separate work).

# Kierros 2 · Sivukysymys (21.12.2026)

Prototyyppi: `design-system/prototypes/rounds/2026-12-21-sivukysymys-1/`
(`NOTES.md` kertoo tilanteet, valinnat, oletukset hostista ja kysymykset).
Rakennettu sivu:
`design-system/prototypes/dist/2026-12-21-sivukysymys-1/offline.html`.

**Akseli:** milloin sivupolku käynnissä olevasta keskustelusta ansaitsee oman
keskustelun.

| Suunta | Päättää | Hinta |
| --- | --- | --- |
| 1 Sivuvastaus | Ei koskaan: yksi vastaus kentän yllä, suljettuna poissa | Ei jatkokysymystä; työksi muuttuva asia aloitetaan alusta |
| 2 Sivukeskustelu | Kun säilytät sen: väliaikainen paneeli vieressä | Eniten uutta pintaa; puhelimessa peittää alkuperäisen |
| 3 Oma keskustelu | Heti: siirryt uuteen, alkuperäisen tila on paluulinkissä | Pikakysymyskin jättää rivin sivupalkkiin |

**Suositus:** 2, koska sivupolun arvon näkee vasta vastauksesta. Kierroksen 1
Viestistä, kopio ja yhteisten tiedostojen varoitus ovat samat kaikissa, ja
Palaa tähän on tuotannon arkki.

**Kysymykset Jarille:** mikä suunta; riittääkö väliaikaiselle lukuoikeus
(suositus kyllä); tarjotaanko sivukysymystä vain agentin työskennellessä
(suositus kyllä); tuleeko Viestistä joka tapauksessa rinnalle (suositus kyllä).

**Varmistettava ennen toteutusta:** saako erillinen Pi-ajo kesken vuoron
olevan istunnon tiedostosta ehjän kopion viimeisimpään valmiiseen vastaukseen.
Käynnissä olevaa istuntoa ei haarauteta.

**Tarkistus:** `check-round` meni läpi (kolme suuntaa, vaalea ja tumma, 1440 ja
390 px). `flows.mjs` painoi läpi kysymisen, sulkemisen, jatkokysymyksen,
säilyttämisen, paluun, viestistä jatkamisen, kopion ja Palaa tähän -arkin
molemmilla leveyksillä sekä puhelinkehyksen `sandbox`-kehyksessä. Kuvat (DSF 2)
ja skriptit: `/var/tmp/agent-keep/2026-12-21-sivukysymys-1/`.

# Kierros 1 · Jatka toisin (12.12.2026)

Prototyyppi: `design-system/prototypes/rounds/2026-12-12-jatka-erikseen-1/`.
Rakennettu sivu (ei versionhallinnassa):
`design-system/prototypes/dist/2026-12-12-jatka-erikseen-1/offline.html`.
Valitsimessa suunnat 1–4; arviointipalkin vaiheet 1–8 ovat ne tilat, jotka
ihminen kohtaa, kukin työpöytänä (1280) ja puhelimena (390), vaalea ja tumma.
Toiminnot kehyksessä (valikon rivi, Lähetä, suhteen linkki) vievät seuraavaan
vaiheeseen. Sisältö on keksittyä.

## Akseli

**Mistä uusi tapa alkaa ja missä kahden keskustelun suhde asuu.** Kaikissa
suunnissa sama tarina: Aino pyysi raportista pidemmän version, haluaa
kokeilla sen sijaan yhden dian versiota, palaa alkuperäiseen, ja molemmat
agentit muokkaavat samaa `raportti.md`:tä. Kopio (Pi:n `/clone`) näytetään
jokaisessa omana vaiheenaan.

## Suunnat

1. **Viestistä.** Oman viestin ⋯-valikossa on Palaa tähän -rivin alla
   "Jatka erikseen…", joka avaa uuden keskustelun luonnoksena: historia ennen
   viestiä ja viesti kentässä muokattavana; mitään ei luoda ennen
   lähettämistä. Yläpalkin ⋯ tarjoaa "Kopioi keskustelu" ilman kysymyksiä, ja
   suhde näkyy uuden keskustelun lukemarivillä ("↳ Jatkoa: …"), railirivin
   toisella rivillä ja alkuperäisen viestin alla ("↳ Jatkettu erikseen: …").
2. **Palaa tähän -valinta.** Nykyinen Palaa tähän -arkki kysyy ensin "Tässä
   keskustelussa / Uutena keskusteluna"; uutena viesti on arkissa
   muokattavana ja tiedostojen palautus on erillinen valinta, oletuksena
   pois, koska se muuttaisi myös alkuperäisen työtilaa. Suhde on
   historiarivi Palaa tähän -rivien kielellä ("Jatkettu erikseen", "Jatkettu
   toisesta keskustelusta"), ja arkki varoittaa, kun palautus korvaisi
   toisen keskustelun muutokset.
3. **Haarapuu otsikossa.** Viestikuplassa on oma painike "Kokeile toisin",
   ja viesti muokataan paikallaan ennen kuin "Jatka erikseen" luo uuden
   keskustelun. Otsikon vieressä on haaramerkki ⑂ N, joka avaa pienen puun
   (alkuperäinen, haarat ja kopiot haarautumiskohtineen), ja historiassa
   katkoviiva merkitsee haarautumiskohdan.
4. **Versiot railissa.** Yksi toiminto "Uusi versio…" (yläpalkin ⋯) kysyy
   kohdan listasta: ylimpänä "Viimeisin vastaus · kopio", sitten omat viestit;
   seuraavassa vaiheessa viesti muokataan. Versiot ovat railissa
   alkuperäisen alla sisennettyinä (tuotannon `depth`) ja otsikossa on
   versiovalitsin "versio 1 · versio 2".

Kaikissa suunnissa sama yhteisten tiedostojen kerros: uusi keskustelu
kertoo heti, että työtila on yhteinen, ja kun toinen keskustelu on muuttanut
tiedostoa, jota tämä keskustelu muutti, historiaan tulee ennen agentin
vastausta rivi "`raportti.md` muuttui keskustelussa … klo 10.27, kun tämä
keskustelu oli viimeksi nähnyt sen klo 10.19". Suunta 3 näyttää saman
puussa, suunta 4 railin ryhmässä ja suunta 2 lisäksi Palaa tähän -arkissa.

## Mitä kukin olettaa hostilta

Yhteistä kaikille (Pi-tutkimuksen "Why the first two belong together"):

- **Pi RPC.** `get_fork_messages` antaa omat viestit, joista voi jatkaa;
  `fork(entryId)` palauttaa valitun viestin tekstin muokattavaksi ja `clone`
  kopioi nykyisen haaran. Molemmat kulkevat Pi:ssä `runtimeHost.fork`in
  kautta ja **vaihtavat ajossa olevan Pi:n istunnon**, joten selaimen
  keskustelu ei saa vain lähettää komentoa nykyiselle kirjoittajalle: silloin
  vanha keskustelu näyttäisi uuden tapahtumat. Daemon tarvitsee
  lähdekeskustelun levossa, luo uuden natiivin istunnon (erillinen Pi-ajo
  `--session <uusi tiedosto>`, kuten avaaminen nyt), varmistaa sen syntyneen,
  avaa sen omana keskustelunaan ja jättää alkuperäisen kirjoittajan
  ennalleen. Laajennuksen veto ja keskeytynyt luonti näytetään virheenä
  eikä puolivalmiina keskusteluna.
- **Suhde natiivista lähteestä.** Suhteen ("jatkoa keskustelusta X, ennen
  viestiä klo 10.16") on tultava uuden istunnon omasta tiedosta (Pi:n
  haarautuneen istunnon otsake, jossa on emoistunto), ei Habitatin omasta
  rekisteristä. Jos Pi ei kirjaa emoa ja kohtaa, suhde ja sen esitys
  kaikissa neljässä suunnassa vaativat toisen ratkaisun; tämä on
  varmistettava ennen toteutusta (ks. päätökset).
- **Yhteiset tiedostot.** Rivi "muuttui keskustelussa …" olettaa, että daemon
  voi lukea saman ihmisen sisarkeskustelun turn-snapshot-merkinnöistä, mitä
  tiedostoja sen edit- ja write-työkalut muuttivat ja milloin; komennoilla
  muutetut tiedostot eivät näy, kuten Palaa tähän -palautuksessakaan.
  Sisarkeskustelu on saman Unix-käyttäjän oma tiedosto, joten
  käyttäjäraja ei muutu.

Suuntakohtaisesti:

1. **Viestistä**: luonnos ennen luontia on selaimen paikallinen tila
   (kenttä esitäytetty `fork`-vastauksen tekstillä); istunto luodaan vasta
   Lähetä-painalluksesta. Kopio on yksi `clone` ja uuden istunnon avaus.
2. **Palaa tähän -valinta**: sama `fork` kuin 1:ssä, mutta arkki tarvitsee
   rewind-esikatselun lisäksi tiedon sisarista, ja valinnainen
   tiedostopalautus uutena keskusteluna käyttää rewind-laajennuksen
   palautusta uuteen istuntoon (palautus kirjataan uuden istunnon
   merkinnäksi). Varoitus palautuksesta vaatii sisarten muutettujen
   tiedostojen vertailun ennen palautusta.
3. **Haarapuu**: puu vaatii kaikkien saman juuren istuntojen luettelon
   (emo-linkit natiiveista otsakkeista koko työtilan istunnoista) ja
   haarautumiskohdan viestin; luettelon on oltava rajattu lukema, ei
   välimuisti.
4. **Versiot**: kuten 3, ja lisäksi railin pitää ryhmitellä rivit emon
   mukaan, mikä muuttaa railin järjestyssääntöä (nyt rivit järjestyvät
   tilan ja ajan mukaan, ei sukulaisuuden).

## Suositus

**1 · Viestistä**, ja suunnan 3 haaramerkki myöhemmin, jos haaroja syntyy
käytössä useita saman keskustelun ympärille.

- Toiminto on siellä, missä ajatus "olisin pyytänyt toisin" syntyy: omassa
  viestissä, Palaa tähän -rivin vieressä. Verbit erottavat ne (palaa / jatka
  erikseen), ja molemmat alkavat samasta kohdasta, joten ihminen oppii yhden
  paikan.
- Se ei muuta Palaa tähän -arkkia, joka jo tekee vaikean tiedostopäätöksen.
  Suunta 2 lisää samaan arkkiin kolmannen ulottuvuuden (missä, keskustelu,
  tiedostot), ja sen "palauta myös tiedostot uutena" on houkutteleva valinta,
  joka muuttaa alkuperäisenkin työtilaa.
- Luonnos uutena keskusteluna näyttää heti oikean lopputuloksen: uusi
  keskustelu, historia valittuun kohtaan, viesti kentässä. Mitään ei luoda
  ennen lähettämistä, joten peruminen ei jätä tyhjiä keskusteluja.
- Rail pysyy ennallaan; suhde on yksi rivi uudessa keskustelussa ja yksi
  alkuperäisessä, eikä uutta navigointirakennetta tarvita.

Hinta: suhde näkyy vain yhdellä rivillä kummassakin, ja useampi haara saman
viestin kohdalla on lista viestin alla. Suunta 4:n versiot sopisivat
paremmin, jos ihmiset vertailevat malleja säännöllisesti, mutta railin
ryhmittely emon mukaan on suuri muutos yhdelle toiminnolle. Suunta 3:n
kuplapainike lisää jokaiseen viestiin näkyvän kontrollin.

## Kysymys Jarille

Ehdotan seuraavaksi kierrosta, joka viimeistelee suunnan 1 ja kokeilee
**kopiota mallin vaihdon yhteydessä**: mallivalitsimeen rivi "Kokeile
toisella mallilla (kopio)", joka tekee kopion ja vaihtaa sen mallin yhdellä
valinnalla, sekä yhteisten tiedostojen rivin kolme muotoa (pelkkä tieto,
tieto + "Näytä muutos", agentille kerrottu automaattisesti). Sopiiko, vai
haluatko ensin nähdä suunnan 1 ja 3:n yhdistelmän (haaramerkki vasta
toisesta haarasta alkaen)?

## Päätökset myöhempää tarkistusta varten

- **Suhde natiivista otsakkeesta.** Oletettu, että Pi kirjaa haarautuneen
  istunnon emon ja kohdan, ja Habitat lukee sen sieltä. Vaihtoehto: daemonin
  oma linkkitallenne, jota projekti välttää (toinen totuuden paikka).
  Varmistettava Pi:n istuntomuodosta ennen toteutusta; jos tietoa ei ole,
  kysymys on arkkitehtuuripäätös.
- **Tiedostot jaetaan, ei kopioida.** Uusi keskustelu näkee työtilan
  sellaisena kuin se on nyt, myös alkuperäisen myöhemmät muutokset.
  Vaihtoehdot: worktree jokaiselle haaralle (raskas, vain Git-työtiloissa)
  tai tiedostojen palautus haarautumiskohtaan (muuttaa alkuperäisen
  työtilaa). Valittu, koska se on totta nykyisessä mallissa eikä lupaa
  eristystä, jota ei ole; suunta 2 näyttää palautuksen valinnaisena.
- **Luonnos ennen luontia.** Suunnassa 1 uusi keskustelu syntyy vasta
  Lähetä-painalluksesta. Vaihtoehto: `fork` heti ja tyhjä keskustelu
  kentän kanssa. Valittu, koska peruttu kokeilu ei jätä tyhjää keskustelua
  railiin.
- **Kopio ilman kysymyksiä.** Suunnassa 1 ja 3 "Kopioi keskustelu" tekee
  kopion heti. Vaihtoehto: arkki kuten suunnassa 2. Valittu, koska kopio
  ei poista eikä muuta mitään, ja yhteiset tiedostot kerrotaan kopion
  ensimmäisessä näkymässä.
- **Uuden keskustelun nimi.** Prototyypissä jatko saa automaattisen
  otsikon uudesta viestistä ja kopio nimen "(kopio)". Vaihtoehto:
  "(jatko)"-pääte. Valittu, koska otsikointi tekee jo tämän ja railissa
  suhde näkyy toisella rivillä.
- **Haaramerkin kuva.** Suunnan 3 merkki ⑂ on prototyypin oma. Railissa
  `branch`-kuvake tarkoittaa jo worktree-agenttia, joten toteutus tarvitsee
  eri merkin, jos suunta 3 valitaan.
- **Muutosrivin laukaisija.** Rivi näytetään, kun sisarkeskustelu on
  muuttanut tiedostoa, jota tämäkin keskustelu muutti, sen jälkeen kun tämä
  viimeksi koski siihen. Vaihtoehto: kaikista työtilan muutoksista (myös
  muiden kuin sisarten), mikä olisi meluisaa.

## Evidenssi

- Tarkistus: `check-round.mjs` kävi kaikki neljä suuntaa vaaleana ja
  tummana 1440 ja 390 px:n levyisinä, klikkaukset kunkin suunnan omilla
  vaiheilla, ei konsolivirheitä: 80 kuvaa,
  `/var/tmp/agent-keep/proto-conversation-branch/r1-check/`.
- Vaihekohtaiset koko sivun kuvat:
  `/var/tmp/agent-keep/proto-conversation-branch/*.png`.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-jatka-erikseen-1
```

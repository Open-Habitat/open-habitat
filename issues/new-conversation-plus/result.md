# Result

## What changed

The browser half is implemented behind the shared `new-shell` switch, on top
of the landed server contract (`/api/v1/account/workspace-quick-choices`).

- A plus in the sidebar (above the rail title) and in the phone's upper corner,
  with Alt+N, opens an empty message field. No conversation is created and no
  agent starts before the first message is sent. The workspace's own start
  button, the rail's row actions, the home cards and a schedule's prompt-change
  path open the same field when the switch is on. With the switch off the old
  paths are unchanged.
- The field carries the workspace place: the name, why it is suggested (`olit
  juuri täällä`, `oletuksesi`, `käytät tätä eniten` or `Vaihdettu, oli …`),
  up to five buttons, `Muut` with search, and the default line. Changing the
  place keeps the text and attachments (the draft is moved to the new
  workspace's new-conversation draft before the route changes).
- `Muokkaa` opens the person's list: dragging or arrow keys, `Oletukseksi`,
  remove, add, `Palauta käytetyimmät`, announcements and `Kumoa`. Saves go
  through `PUT /api/v1/account/workspace-quick-choices`; a failed save restores
  the previous visible list and says so.
- An offer of a newly common workspace (`Lisää` / `Ei`) answers the contract's
  offer, and its answer is removed from the place once saved.
- `#` at the start of the first message lists and completes workspaces;
  selecting one removes the token and changes the place. A whole name followed
  by a space does the same. Elsewhere in the message `#` stays text. Enter,
  arrows, Tab and Escape work in the list.
- An unfinished new-conversation draft stays in its workspace's existing
  session-storage draft; the plus scans the person's quick order for it and
  resumes it with the `Tämä viesti jäi kesken` line and `Aloita tyhjästä`.
- Explain-mode cards NC01–NC05 describe the plus, the place, the list editor,
  the offer and `#`, in Finnish, English, Japanese, Simplified Chinese and
  Traditional Chinese. All other new texts are in the same five languages,
  and the locale source records are refreshed.
- The new shell's phone corner reserves space for the plus so it does not
  overlap the conversation header.

### The page brought to the chosen look (round 5, direction 2)

The place now follows the chosen prototype's *Omassa listassa* page, measured
in the same browser against the prototype:

- It stands freely above the field with no card: no border, no surface, no
  inner padding; the same 4 px rhythm and 8 px alignment as the field.
- The workspace's tile is 40 px and its name 26 px (22 px on a phone) in the
  workspace font.
- The five buttons and `Muut` are surface white, 34 px (44 px on a phone),
  with the 18 px tile, an 8 px gap and the name in the workspace font; `Muut`
  is ordinary weight, and the selected button keeps the accent-soft state.
- One reason line says why the workspace is suggested. Under the buttons the
  chosen page's line appears: `Napit käytön mukaan` before the person has a
  list, and the default line once there is one; the duplicate default reason
  is gone. `Muokkaa` is a text link.
- Opening a new conversation from a conversation shows `Palaa: <title>` at
  the top of the stream and returns there. The field placeholder names the
  workspace (`Kirjoita agentille, <name>`).
- The unwritten empty conversation no longer creates a row in *Sinun vuorosi*
  or raises the number on the phone menu, the workspace or the rail; those
  appear only after the first message is sent.
- While the place is shown, the start page (*Aloita tästä*) and the
  explanation offer give way, as the prototype notes say; they remain when
  there is only one workspace and no place.
- The list editor and `Muut` open from the buttons' own place (above them when
  there is room, clamped to the window) and as a bottom sheet on a phone, like
  the product's other sheets. The editor's rows use last-used wording and its
  footer buttons match the prototype's white buttons.

### Last measured state of the page parts

Prototype: `rounds/2026-12-26-ensisilmays-5-pikavalinnat`, direction 2,
moment 1, 20 invented workspaces. Product: the synthetic lab with the same
20 synthetic workspaces in its snapshot and quick choices, `new-shell` on, in
the same Chromium at 1440×900 and 390×844 (900×900 checked too). Values below
are computed styles and border-box sizes; where two numbers are given they are
`1440 / 390`.

| Part | Computed style / box | Prototype | Product |
| --- | --- | --- | --- |
| Place container | font/colour | Instrument Sans 12.5/17.5, w400, ink-2 | same |
| | border/background/padding/margin | none / transparent / 0 8px / 0 -8px 10px | same |
| | layout, gap, box | grid, gap 4px, 748×201.5 / 378×285.5 | same |
| Lead | font/colour/height | 12.5/17.5, w400, ink-2, h 17.5 | same |
| Name tile | box/radius/font | 40×40, r10, 16px w600 glyph | same |
| Workspace name | font/weight/line-height | JetBrains Mono 26/31.2 w600 / 22/26.4 w600, ink | same |
| Reason line | font/colour/gap/height | 12.5/17.5 w400, ink-2, gap 2×12, h 26 | same |
| Key hint | font/colour | 12.5/17.5, muted, right-aligned; hidden on phone | same |
| Five grid | columns/gap/margin/height | 3 / 2 cols, gap 6, mt 2, h 74 / 144 | same |
| Place button | layout/gap/padding/height | flex, align centre, gap 8, pad 0 12, h 34 / 44 | same |
| | background/border/radius | surface white, control-line 1px, r8 | same |
| | selected state | accent-soft, accent line + 1px inset | same |
| | text | 12.5/15, w400, ink, start-aligned | same |
| Button tile + name | mark / name | 18×18 tile 16 / JetBrains Mono 12.5/15 w600 | same |
| `Muut 15…` | weight/colour/background/height | w400, ink-2, surface, h 34 / 44 | same |
| Home line | font/colour/gap/height | 12.5/17.5, ink-2, gap 2×12, h 26 / 40 | same |
| `Muokkaa` | font/weight/colour/decoration/height | 12.5 w600, accent-ink, underline, pad 0 6, transparent, h 26 / 40 | same |
| Editor dialog | font/background/border/pad/radius | Instrument Sans 13.5/17.55, surface, line-strong 1px, pad 0, r8 | same |
| | box, placement | 560×324.8 / 374×391; x = place x, 6px above buttons; phone sheet 8px from sides and bottom | same |
| Back link | font/colour/gap/padding/height | 12.5/15, muted, gap 6, pad 0 8 0 2, h 34 / 44 | same |

Remaining measured differences, all with a reason: at 900 px the product's
place is 504 px wide against the prototype's 572 px because the shell's rail
takes a different column width (the rail is being changed by
`arrive-where-you-were`); the reason text is shorter because the product has
no workspace description field (`Käytät tätä eniten` instead of the
prototype's invented `Kotisivun sivut, kuvat ja julkaisu · olit juuri
täällä`), so the right-aligned key hint's auto margin differs; and on a phone
the product hides the key hint with CSS rather than omitting the element.
With the place shown, `start-here` and `explain-strip` both measure 0 in the
product.

## Proof

- `scripts/test-focused.sh --area web`: passed — Biome check, typecheck, UI
  reference check and the full Vitest run (344 files, 3038 tests).
- `scripts/test-focused.sh --area browser --spec new-conversation-plus.spec.ts
  --tag @new-conversation-plus`: 4 passed. It covers mouse and keyboard
  use (Alt+N, arrows in the five buttons, Escape closing `Muut`, `#` at the
  start and whole name + space, Enter selecting), 1440 and 390 px, the offer,
  list edit with undo, draft recovery by the plus, and asserts zero `POST
  /api/v1/conversations` before the first send and at least one after it. It
  also asserts the chosen look's observable rules: the single default line and
  no duplicate reason, the workspace placeholder, `explain-strip` and
  `start-here` absent while the place is shown, no *Sinun vuorosi* row/count
  or workspace/phone count before the first send, the list anchored above the
  buttons, the phone sheet at 8 px from the sides and bottom, and `Palaa`
  returning to the conversation it came from.
- I saw the new browser assertions fail against the previous code before the
  fixes: 4 failed (the duplicate `Oletuksesi`, the *Sinun vuorosi* row and
  phone badge, and no `Palaa` link). After the fixes the same spec is 4
  passed.
- `scripts/test-focused.sh --area browser --spec first-message-close.spec.ts
  --tag @first-message-close`: 2 passed, with the switch off and with
  `new-shell` on. The first message is found once after closing the tab while
  creation is held, sent or left in the field, never both.
- `scripts/test-focused.sh --area contracts`: passed (149 schemas, 241 fixtures,
  54 scenarios); the catalog check reports 0 untranslated strings in ja,
  zh-CN and zh-TW and none of this issue's keys among the pre-existing
  changed-English notices for other features.
- Screenshots from the product at 1440, 900 and 390 px, light and dark,
  Finnish and English, including the `Muokkaa` and `Muut` dialogs and the
  `Palaa` link from a real lab conversation, are under
  `~/.local/state/oh-conductor/shots/new-conversation-plus/`. The main
  pictures use the same 20 synthetic workspaces as the prototype comparison.
- I saw the new browser spec fail while whole-name completion did not fire on
  first input and while the phone plus overlapped the header; both were fixed
  before the passing run. The zero-POST assertion is the check that fails for
  the old immediate-creation path.
- A few earlier whole-suite Vitest runs timed out in unrelated tests
  (`FileViewer`, `GitLabConnection`, `finnishScan`) under host load; the final
  focused web run above was clean.

## Limits

- The schedule's workspace choice from the prototype has no production UI to
  attach to: schedules are created by asking the agent, and the Ajastukset page
  has no new-schedule field. The schedule prompt-change action opens the
  new-shell empty field in the schedule's workspace with its draft, so the
  quick place is used when that field exists.
- The prototype's sixth list item under the line is not supported: the server
  contract limits the saved list to 1–5 workspace ids, so adding is disabled at
  five with the reason `Kaikki viisi nappia ovat varattuja.`
- `Muut` lists and searches existing visible workspaces; creating a new
  workspace from that dialog (the `uusi työtila` row in NOTES.md item 7) is not
  built here, because the product's New workspace page owns creation.
- Unfinished unsent drafts remain in session storage as before (the plus finds
  them in the same tab); only a first message already being created is kept in
  local storage by the separate first-message recovery fix.
- The front page's field was not made, as the issue says.
- Workspace descriptions (`ABOUT` in the prototype) have no product field, so
  the reason line carries only the suggestion reason; the prototype's
  description prefix is not reproduced.

## Decisions for later review

- **Deferred creation on the existing route, not a separate `/new` route.**
  Choice: `/workspaces/<id>?conversation=new` with a `deferred` creation view
  and `onFirstMessage` starting the existing creation path. Alternative: a
  prototype-like `/new` page. Why: it reuses the production composer,
  attachments, dictation, start page, model picker and creation recovery, and
  the phone and workspace layouts stay consistent; nothing is created until
  the first send.
- **Draft moved between existing per-workspace keys.** Choice: the existing
  `creationKeys(identity, workspace).draft` storage, moved to the target
  workspace when the place changes and resumed by scanning quick order.
  Alternative: a new global new-shell draft key. Why: it needs no new store and
  keeps working with existing prepared drafts, link arrivals and the
  first-message recovery path.
- **Contract's five-item limit wins over the prototype's sixth row.** Choice:
  `Muut` shows non-button workspaces and editing stops adding at five.
  Alternative: keep six in the editor and send only five. Why: the server
  contract refuses a list over five, and silently dropping a choice would be
  worse than disabling the action with its reason.
- **Offer shown also when the offered workspace is currently open.** Choice:
  answer the offer from the place regardless of which workspace is open;
  alternative: hide it while standing in the offered workspace. Why: a person
  who opened it from `Muut` can still add it to the buttons without going
  elsewhere.
- **No duplicate default reason.** Choice: when a saved list exists and the
  under-button line already says `Oletus <name>, kun mikään työtila ei ole
  auki`, the reason line is empty; before a list it says `Oletuksesi` and the
  under-button line says `Napit käytön mukaan`. Alternative: keep `Oletuksesi`
  in both states as the prototype does when the workspace has no description.
  Why: the product has no workspace description, so keeping it would print the
  default twice; the chosen page's own line remains under the buttons.
- **Start page and explanation offer give way to the place.** Choice: hide
  `StartPageRead` (which carries `Aloita tästä` and `Mitä näytöllä on?`) while
  the place is shown; keep it when there is one workspace and no place.
  Alternative: keep them above the field. Why: the prototype notes say
  `Aloita tästä` gives way when the same spot holds the waiting/place content,
  and otherwise the page crowds the field.
- **Back link recorded only from a real conversation.** Choice: `Palaa:
  <title>` is shown when the plus is opened while a conversation is open, and
  returns to that conversation's route; from the workspace list or a workspace
  page no back link is shown. Alternative: always show `Palaa: Etusivu`.
  Why: the brief asks for it when one came from a conversation, and the
  product's own workspace link already covers leaving a workspace page.
- **The empty deferred view is not a rail creation.** Choice: filter
  `creationViews` entries that are deferred and have no session out of
  `railCreations`; they enter the rail only after the first message starts
  creation. Alternative: teach every count surface to ignore them. Why: one
  projection of "what exists" keeps the row, the workspace count and all
  number badges consistent.

## First for a reviewer

- `App.tsx`: `openNewConversation`, `deferredNew` and `creation.onFirstMessage`,
  including coexistence with `rememberPendingCreation`/recovery from the
  first-message-close fix and the switch-off paths; `creationViews` clearing,
  `railCreations` filtering the deferred view, and the new `newPlaceBack`
  capture/clear.
- `NewConversationTools.tsx`: `#` completion timing (native input event runs
  before React's change commit; whole-name completion is handled in the draft
  effect), dialog focus/Escape after the placement layout effect, `dialogStyle`
  measurement and phone sheet, the reason/default-line decision, list
  save/undo and failed-save rollback.
- `WorkspaceRailView.tsx` and `Navigation.tsx`: plus placement with the new
  shell's place strip, collapsed rail and phone toolbar; the phone fixed
  positioning and header padding rule.
- `BrowserConversation.tsx`/`PendingConversation.tsx`: `newShellPlace` inside
  `beforeField` for the creating view and the first-message model picker path;
  `newShellBack` placement in the stream, `hideStartPage` on `CreationEmpty`,
  and the workspace-naming `idlePlaceholder`.
- `useWorkspaceQuickChoices.ts` and `workspaceQuickChoicesState.ts`: request
  refresh key, workspace visibility filtering and place resolution.

## Review fixes (findings 3, 4 and 7)

- **Changing the place onto an unfinished draft (finding 3).** When the text
  carried from another workspace would replace a nonempty, different draft in
  the destination, the destination's earlier draft is kept in session storage
  beside its draft key (`…:draft:new:<workspace>:kept`), the carried text
  becomes the active draft, and one short line (in Finnish, English, Japanese,
  Simplified and Traditional Chinese) offers to bring the other one back with
  one press. The press swaps the two drafts, so both survive and either can be
  brought back. The storage key stays out of `heldMessages.ts`.
- **A settled creation no longer reopens from `+` (finding 4).** Opening a new
  empty conversation replaces a completed creation record in this tab with the
  deferred empty view; archiving with nobody waiting follows the same path. A
  creation still in flight, or one waiting for dictation to finish, keeps its
  record.
- **Escape dismisses `#` completion through the space (finding 7).** The
  dismissal now remembers the token's start and term, survives extending the
  same token and the terminating space that completes a whole workspace name,
  and resets only when the person starts a different token.

Proof: the new `@shell-review` browser cases in
`web/tests/new-conversation-plus.spec.ts` cover the kept destination draft with
both swaps, and `+` after a conversation created in the same tab. Seen before
the fixes: both browser cases failed on the pre-fix code — the destination's
kept draft had no line because its old text had been overwritten, and the plus
reopened the conversation just made (`?conversation=pi:…`) instead of
`?conversation=new`. Both passed after the fixes (together with finding 6's
case, 3 passed). The new unit case in
`web/src/app/NewConversationTools.test.tsx` covers Escape then the whole-name
space; it failed before the fix (`onChoose` was called with `ws_koti`) and
passed after it. The full focused web run passed (350 files, 3059 tests,
including Biome, typecheck and UI reference).

Limits: a workspace keeps one kept-draft slot; a second collision in the same
workspace replaces the earlier kept text only if the active destination draft
is overwritten again before either is restored. The kept draft is not scanned
by the plus's unsent indicator while the active draft is empty.

Decisions for later review: the destination keeps the earlier text in a sibling
session-storage key and swaps with the incoming text, rather than refusing the
move or opening a confirmation dialog; one press restores the other draft
without putting the person in a modal. The kept text is not put in
`heldMessages.ts`, which another worker owns for recovery findings.

Review these first: `App.tsx` `openNewConversation`'s collision branch and the
`kept`/`onRestoreKept` props it passes to `NewConversationTools`, the settled
creation replacement condition, and the `passed` token dismissal in
`NewConversationTools.tsx`.

## Acceptance

The acceptance criteria stay unticked for the human live trial and the
independent review run by the conductor on the landed change.

## Second review fixes (findings 1, 4 and 6)

- **A second place collision keeps every put-aside draft (finding 1).**
  Confirmed in `App.tsx`: the destination kept one sibling string, so a
  second collision overwrote the earlier kept text. The kept slot now holds
  every put-aside draft in order, and the restore control swaps the active
  text with the next kept draft so repeated presses bring back every one.
  The conductor's direction was kept: no move is refused and no text is
  thrown away. Browser case `@shell-review a second collision keeps every
  put-aside draft` failed before the fix (it saw `alpha, gamma, alpha`; beta
  was gone) and passes after it.
- **Reloading `?conversation=new` keeps the idle composer (finding 4).**
  Confirmed: the new-shell redirect condition treated the route as an
  old-shell creation attempt whenever `creationViews` was empty after reload.
  Under the new shell, `?conversation=new` with no pending or uncertain
  creation now reconstructs the idle deferred composer and place instead of
  redirecting to the workspace page. Browser case `@shell-review reloading an
  unfinished new conversation keeps its composer` failed before the fix (the
  place was gone after redirect) and passes after it.
- **Kept drafts return through the plus and are promoted when opened
  (finding 6).** Confirmed: discovery looked only at the active draft key,
  which creation adoption removes, and a workspace with no active draft did
  not use its kept text. Unsent-draft discovery now counts kept drafts too,
  and opening a workspace with no active draft promotes its first kept draft
  into the active slot with the resume line. Browser case `@shell-review the
  plus finds a kept draft after the active one was sent` failed before the
  fix (it opened the default workspace instead of the kept draft's) and
  passes after it.

Decisions for later review: kept drafts are stored as an ordered JSON array
in the existing sibling session-storage key (plain text from the earlier
single-slot format is still read); the restore button cycles through them
rather than showing a chooser or modal. Limits: the kept list lives in this
tab's session storage like the active draft, and direct links to a workspace
with only a kept draft show the existing restore line until the draft is
restored or the plus opens it.

Review these first: `App.tsx` `readKeptDrafts`/`writeKeptDrafts` and the
collision, restore, discovery, promotion and reload-deferred paths, and the
new `@shell-review` cases in `web/tests/new-conversation-plus.spec.ts`.

Final focused checks after rebase onto main: `@shell-review` in
`web/tests/new-conversation-plus.spec.ts` 5 passed; `arrive-where-you-were.spec.ts`
`@arrival-default` 2 passed; `lab-quick-model-choice.spec.ts` 7 passed; Go
`TestPiModelList*` passed; contracts passed; web typecheck passed. The full
focused web command currently stops before tests on a pre-existing biome lint
error in main's `web/src/app/SwitcherHost.tsx` (extra `identity` dependency
from commit 5375a0a04, not touched here); running the web suite directly
passed 353 of 354 files with one unrelated `HistoryView` language-load hook
timeout that passed when rerun alone (51 tests), and the one Japanese
translation check failure was fixed and the catalogs test then passed (257).

After the final main rebase, the `@shell-review` browser run had one
interactive flake in `the plus finds a kept draft after the active one was
sent` (the place click ran before the carried text settled); the same case
passed when rerun alone, and the other four passed.

## Fast input after changing conversations

The address moved before the old field because React Router scheduled the
location change as a transition. The app's route table has no async data
loader, and `BrowserConversation` mounts independently of the transcript
read. In 0.1.26 the rail uses the same router configuration and ordinary
link navigation, so the same gap exists with the experiment off.

The router now commits at the normal event priority, including when a link
or browser history chooses the destination. A new draft takes keyboard
focus as its field commits, as the chosen round specifies. A full `#` name
and space chooses the workspace in the draft's commit, before the next key
can land in the old workspace. The existing field stays mounted when the
new conversation receives its ID; send and draft storage are unchanged.

**Decisions for later review:** Turn off transitions for route commits, not
for transcript work. Adding `flushSync` to the plus alone misses links and
Back; a separate flag on the old composer would duplicate the route's
ownership. Keep the existing focus preference for rail links and focus an
empty new draft at commit, not on a timer that might find another view's
field.

Focused self-review: route priority and focus affect both shells. Check
PUSH/POP first, then the hash and place-to-place draft transfer and the
creation-to-ID view key. Settings and the place overlay keep their own
focus and make the conversation below inert. Transcript work is still
separate. The independent review and a live trial are still open.

Red proof on the pre-fix bundle: at 6× CPU slowdown and 350 ms network
latency, **plus, Alt+N, and the rail row each left the old field editable
at the immediate paste**. Archive and Back passed that run, as did the two
place-collision cases; archive already synchronously commits its departure.
The regression presses and pastes without waiting for the destination,
checks that the old field isn't editable, and verifies where the send goes.
After the fix and rebase, 19 Chromium cases passed in
`new-conversation-plus.spec.ts`, including immediate typing after the
place button and full `#` name, the original collision tests, and four
Finnish/English captures at 1440 and 390 px. The focused web static, unit
and component check also passed after rebase (3,107 tests). This was a
synthetic-host trial; 0.1.26 was checked in source, not replayed on an
installation.

## Trial follow-up: workspace suggestions

A typed `#` search ranks prefixes of the display or directory name before
matches in the middle, then breaks ties by days used. The regression test
failed before the fix: the opaque ID came first and the renamed directory
was missing. The unit test passed with the fix, and the Chromium case chose
a workspace with Enter and preserved the list behavior in three runs after
rebasing. The Finnish and English captures use synthetic names at 1440 and
390 px.

**Decisions for later review:** Keep the arranged button order for bare `#`
instead of sorting it by usage: with no text to search, the person's list
still sets the order. Review the two name sources and the boundary between
empty and nonempty queries first. The exact-name Space shortcut is unchanged.

### Resources during a pending creation

The release browser run and three isolated runs stopped at the fixture's
old premise: the URL had committed while the workspace was still rendered.
The synchronous composer change already removes that workspace. With that
intentional state asserted instead, three diagnostic runs kept Resources
open through the held create reply and returned to a writable native
conversation when Resources closed.

**Decision for later review:** keep the pending-create interleave and all
Resources assertions; require the outgoing workspace to be gone at the
route commit rather than resurrecting the old render race.

## Text typed just before changing workspace

The release browser run reached the right destination but showed an empty
field after the third draft's workspace change. In local reproductions on
the same path with one collision, the native `input` event held the new
text in the focused textarea. A React commit then restored the old value
before the event reached the bubbling `onChange`: the same textarea was
still connected, but the edit never reached session storage. The next
workspace press moved an empty draft. The new text was neither in the
source nor in the destination's kept drafts; the destination's earlier
text was kept. This rules out a remount, a delayed save and a read-only
field in the reproduced failure. The original failure snapshot alone
cannot establish the exact interleave in that run.

At 6× CPU and 350 ms network latency, I saw the new Chromium regression
fail before the input fix: a real composer update during native input
cleared the new draft, leaving the correct destination empty. The test
forces that interleaving rather than relying on slow replies. It leaves
the original three-draft collision and its restore assertions intact.

The workspace controls also used their last rendered text rather than
the draft source. Independently, the component regression failed before
that correction: an immediate press passed an empty string even though
the current draft held text and an attachment reference.

**Decisions for later review:** Save native edits during input capture,
before an intervening render can restore the old controlled value. Keep
`change` for change-only input and skip duplicate handling of `input`.
Read the live draft on a quick button, its digit shortcut, More and Undo;
keep the existing collision queue rather than delaying input or adding a
second store. Self-review focused on event ordering, the unchanged `#`
transformation, and shared composer consumers: command suggestions, other
input sources and first-send ownership. Independent review and the
release-gate rerun are still open.

After rebasing onto main, all 44 Chromium cases in
`new-conversation-plus`, `arrive-where-you-were` and `first-message-close`
passed with the gate's reply settings, including the forced interleave at
6× CPU and 350 ms network latency and the original collision tests. The
full web check passed (3,125 tests in 354 files, plus static checks and
regenerated UI reference). Finnish and English captures were taken at
1440 and 390 px. A separate seeded restart check exposed the unrelated
`@first-message-lost-reply-restart-duplicate`; no restart behavior was changed.

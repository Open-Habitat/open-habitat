# Result: one quick picker for the model and its level

## What changed

All behind the `quick-model-choice` experimental switch; with it off the
existing pickers and pages are unchanged.

- The sheet already landed on `main` is now usable on the real pages: the
  shared quick picker places its panel with `useOverlayPosition` from
  `react-aria` inside the conversation pane, like the conversation's model
  details panel, and keeps the phone bottom sheet. The panel shrinks to the
  window instead of being cut at the left or bottom edge, and the workspace
  popover's panel shrinks and scrolls inside its popped bounds while the old
  picker's popover scroll still works. Escape closes the panel from its chip;
  trigger buttons expose `data-model` and `data-thinking` as the old picker did.
- Every remaining model picker moved to the same panel when the switch is on:
  the AI settings default, recovery and recap selectors in `PiModelSelector`
  (retaining their staged commit, "also default" checkbox, automatic
  background choice and background model exclusions), the workspace
  default-refused flow, and the helper/worker refusal picker. There is no
  browser continuation-model picker; a Jatkumo offer's model is chosen by the
  agent's CLI or inherited and shown read-only in the browser card.
- The browser host now serves a synthetic `/api/v1/pi/model-list` fixture with
  the real route's shape and persists `enabledModels` and
  `modelThinkingLevels` to the synthetic Pi settings, so browser specs
  exercise the page's list writes and fake Pi startup together.
- Found while testing the schedule journey: the gateway dropped
  `X-Open-Habitat-Schedule-Thinking` on schedule list and action requests, so a
  browser's schedule level write reached the daemon as a legacy request and
  was refused. The gateway now forwards `= 1` (and varies the list response on
  it), as it already does for the attention header.
- Added `web/tests/lab-quick-model-choice.spec.ts` against the synthetic lab
  with the switch on: panel placement at 1440, 900, 390 px and a 900×360 low
  window on the message field, new conversation page, workspace default,
  schedule and fallback; composer and new-conversation choices carried in the
  send/create requests; pen to Models page and back with the draft; add,
  keyboard reorder, level, remove and undo; new-version swap and undo, then
  keep-old; schedule's own and fallback level surviving a list-level change;
  recaps and recovery pickers; axe checks on the picker and Models page; and a
  switch-off case asserting the old picker and no model-list reads. Updated
  `settings-experimental.spec.ts` to include the new switch.
- Added a Go test that writes the list through `PiModelListHandler`, verifies
  the pinned Pi reads `enabledModels` and the per-model thinking level, and
  starts a conversation that receives the chosen model and level.
- Refreshed the generated agent UI reference.

## Review findings (of commit 5cad20d2a)

All six browser-side findings were confirmed; each fix has a unit test that was run against its parent commit and failed there.

1. **Two computers silently overwrite each other's list changes.** Confirmed and fixed on both halves: the daemon now returns and checks a list/levels revision, and this tab reads again and applies the person's one change to the fresh list when it still makes sense (up to two retries), otherwise refreshes and explains. Tests: `applies one change to the fresh list after another computer wrote first` and `says so when a change no longer makes sense on the fresh list`; both failed on the base checkout.
2. **Undo discards changes made afterward on another computer.** Confirmed. Undo now resumes only when the current revision is the one its operation produced; otherwise it refuses, refreshes the list and says so. Test: `refuses Undo when another computer changed the list afterward`; failed on the base checkout.
5. **Changing a list level leaves the new-conversation display stale.** Confirmed. A confirmed list write updates the shared Pi default thinking level from the written entry before the catalog reread resolves, so the workspace/model display no longer shows the old level while startup reads the new one. Test: `updates the shared default thinking level as soon as a list level write is confirmed`; failed on its parent with `expected 'medium' to be 'high'`.
6. **Clicking the selected model submits a different level from the row's label.** Confirmed. The selected row computes one effective level for both its label and its press (including the all-models face); a caller's local override is submitted instead of the list default. Test: `picks the selected row's displayed level rather than its list default`; failed on its parent.
7. **A successful schedule level change keeps the old displayed level until another request succeeds.** Confirmed. `scheduleAction` copies the authoritative schedule's `thinking` or `fallback_thinking` together with the model fields, clearing an absent level. Tests: the two schedule write-reply tests; both failed on their parent.
8. **A saved model remains selectable after its sign-in disappears.** Confirmed. Absence from a successfully loaded Pi catalog now marks a saved row unavailable with its reason and disables it; an unloaded or unavailable catalog is not treated as absence. Tests: hook and picker tests; both failed on their parent (`expected undefined to be truthy`, `expected false to be true`).

## Proof

Ran and passed:

- `./scripts/test-focused.sh --area web` after rebasing onto `main` — biome
  (2658 files), typecheck and 345 test files / 3041 tests.
- `./scripts/test-focused.sh --area browser --spec lab-quick-model-choice.spec.ts`
  after rebasing onto `main` — 7 tests passed.
- `settings-experimental.spec.ts`, `settings-model-picker.spec.ts`,
  `worker-model-refusal.spec.ts` and `workspace-model-dialog-overflow.spec.ts`
  after rebasing — 20 tests passed.
- `./scripts/test-focused.sh --area go --go-package ./internal/daemon` with
  `GOFLAGS=-run=^(TestPiModelList|TestScheduleKeepsOwnThinkingLevel|TestPiModelListChosenLevelStartsConversation|TestPiModelListConversationStartsWithNamedModel)$` — passed after rebasing,
  including the real route, pinned Pi read and conversation startup choice.
- `./scripts/test-focused.sh --area go --go-package ./internal/gateway` — full
  package passed before rebasing and
  `TestProxySchedulesThinkingHeaderForwarded` passed after rebasing.

Seen failing before the fixes: the layout browser spec failed with the
workspace panel extending below a 900×360 window (then the workspace CSS made
the panel shrink) and with Escape not closing the new-conversation picker
(then the chip Escape path closed it); the schedule browser test failed with
`400 invalid_request` because the gateway stripped the thinking header (then
the forwarding fix made the save succeed).

Screenshots of the real lab pages at 1440 and 390 px in Finnish and English
are under `~/.local/state/oh-conductor/shots/quick-model-choice/` as
`real-picker-*` and `real-models-*` (light theme).

- **Review fixes:** all 4 touched web test files passed (32 tests); the full web run passed 349 of 350 files (3064 tests); the one failure is the existing `SpinoffConversation.test.tsx` timeout, also reproduced on base commit 5cad20d2a. Each new browser test failed on its parent commit as listed above. Browser spec `lab-quick-model-choice.spec.ts` passed 7 tests with 1 worker after the model-list fixture and seed revision update.

## Limits

- The synthetic lab browser host still runs fake Pi; the pinned Pi round trip
  is the Go test above, not a live installation trial. The new feature still
  needs the maintainer's real use trial, so the remaining acceptance criterion
  stays open and the issue stays in `testing`.
- The helper/worker refusal quick branch has no dedicated browser journey; its
  switch-off path is unchanged and covered by the existing worker refusal
  checks, and the quick branch is a direct reuse of the same panel with the
  worker eligibility filter.
- Drag-to-reorder auto-scrolling near the list edge remains unimplemented from
  the earlier round.
- No external review was commissioned; the independent review is the
  conductor's on the landed change.

## Decisions for later review

- **Panel placement via `useOverlayPosition`**: reuse the product's existing
  conversation-pane positioning instead of a new placement calculation or a
  portalled dialog. Alternative: React Aria `DialogTrigger`/`Popover`; this
  keeps the existing chip/panel DOM, focus and phone-sheet CSS while gaining
  collision flipping and boundary max-height.
- **Workspace popover keeps its wrapper scroll**: the quick panel is made to
  shrink inside the popover, while `.ws-model-popover` keeps `overflow-y:auto`
  so the old picker's long-list scroll test still holds. Alternative: change
  the old picker; left alone to keep the switch-off path unchanged.
- **One `PiModelSelector` quick branch for every scope**: the scope logic
  (default preview, recovery checkbox/commit, background automatic and
  exclusions, new startup choice) stays in one place; only the list body is
  swapped. Alternative: rewriting each caller; more places for the staged
  rules to drift.
- **Gateway forwards the thinking header only as `= 1` on schedule paths**:
  matches the daemon's opt-in contract and the existing attention/reply-line
  forwarding, without passing arbitrary browser headers. Alternative: forward
  all headers, rejected as unnecessary exposure.
- **Synthetic model-list fixture in the browser host, real pinned Pi in Go**:
  follows the browser host's existing synthetic Pi boundary and avoids making
  every browser interaction spawn the native SDK helper. Alternative: mount
  the real handler in the browser host; rejected for fixture consistency and
  speed.
- **No browser continuation-model picker to move**: the browser handoff card
  only displays the offered model; the agent's handoff command chooses the
  model through the daemon catalog. Recorded here rather than inventing a new
  browser control.

- **Revision retry and guarded Undo.** Choice: re-read and reapply one change after `model_list_stale`, bounded to two retries; Undo compares the revision produced by its operation and refuses otherwise. Alternative: an operation-specific inverse for Undo, or automatic reapply of old snapshots. Why: the fresh build handles concurrent unrelated changes, while refusing undo avoids reverting another computer's work.
- **Update shared default level immediately.** Choice: apply the written entry's thinking to the shared Pi catalog state before the refresh completes, then refresh for authority. Alternative: disable starting until the refresh returns. Why: the display and the next start agree at once without blocking the person.
- **One effective row level.** Choice: one computed level feeds both the label and the press of the selected row. Alternative: a separate action to restore the list default. Why: the row and the submitted value cannot disagree; restoring the list default remains an explicit level change.
- **Missing catalog row is unavailable.** Choice: only a successfully loaded catalog makes an absent saved model unavailable; an unavailable catalog leaves readiness unknown. Alternative: treat absence always as unavailable. Why: a transient failed catalog read must not mark the whole list unselectable, while a successful catalog missing the model is the real disconnected-sign-in case.

## First places for a reviewer

1. `internal/gateway/proxy_linux.go` and `schedules_linux.go` — the header
   forwarding condition and `Vary` header; make sure no other browser header
   is newly passed.
2. `web/src/components/QuickModelPicker.tsx` — `useOverlayPosition` style
   overrides, phone media state, panel `maxHeight`, Escape handling and the
   new `before`/`after`/`routes`/`showLevel`/`closeOnPick` props.
3. `web/src/app/PiModelSelector.tsx` — quick branch for default/recovery/
   background/new scopes, especially the recovery commit and background
   automatic/exclusion paths.
4. `web/src/app/WorkerRefusalRows.tsx` — quick panel eligibility mapping and
   staged send choice.
5. `test/browser-host/pi_model_list.go` — synthetic list/update/keep-old
   fixture and its settings persistence; and the new browser spec's route
   assumptions.

## Second review fix (finding 5, browser half)

- **A pattern-only Pi list says it has patterns not shown here (finding 5).**
  The daemon now exposes `has_unrepresented_patterns` (see @own-model-list).
  The Models page and the quick picker show one line from
  `quickModelChoice.ts` in Finnish, English, Japanese, Simplified and
  Traditional Chinese when it is true, and the Models page no longer says
  there are no models on that list. Component case in
  `QuickModelPicker.test.tsx` failed before the fix (no line) and passes
  after it.

Decision for later review: the line states only that Pi's list also has
patterns not shown here; it does not list or edit the patterns, as the
conductor's direction asked for one plain line.

Review this first: the `quick-unrepresented` lines in
`QuickModelPicker.tsx` and the five `quickModelChoice.ts` `unrepresented`
messages.

Final focused checks after rebase: `lab-quick-model-choice.spec.ts` 7 passed;
the touched QuickModelPicker/quickModelList/PiModels tests passed; catalogs
test 257 passed after joining Pi to the Japanese line without a typed space;
the full focused web command was blocked by main's pre-existing biome lint in
`web/src/app/SwitcherHost.tsx`.

## Trial follow-up: Models opens at the top

Models has its own view with a heading and back arrow. It no longer lands on
the AI settings row after the model catalog or renders those settings below
the editor. The pen case failed before the fix because the old *Edit list*
button was still in the page. It passed three times after rebasing, including
the heading and back arrow in view at 1440 px, returning to the draft,
keyboard search, list editing, and an axe check. Finnish and English captures
at 1440 and 390 px use the synthetic model catalog.

**Decisions for later review:** Keep the existing Models link and back
behavior rather than adding a new URL. Settings search previews the AI section
without losing its field, then opens Models on selection. Review the search
preview/commit split and the overlay and direct-link scroll owners first.

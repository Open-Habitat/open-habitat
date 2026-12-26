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

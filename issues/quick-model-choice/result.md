# Result: one quick picker for the model and its level

## What changed

All behind the new `quick-model-choice` experimental switch; with it off the
existing pickers and pages are unchanged.

- Added the shared quick model list client (`web/src/app/quickModelList.tsx`):
  reads `/api/v1/pi/model-list`, rereads on window focus and visibility, and
  rereads the list again before every edit. It writes the complete list, keeps
  an undo snapshot, and handles cheaper "keep old" answers through the account
  preferences (`keep_old` / `forget_old`).
- Added the shared quick picker panel (`web/src/components/QuickModelPicker.tsx`)
  with one's own list and levels, all models with older models folded away,
  short "what it suits" words, speed and usage/price bars, and one-row new
  version offers with Undo.
- Added the Settings › AI › Models page (`QuickModelsPage`): own list beside
  all models on wide screens, tabs on narrow screens, level per model,
  reordering, removal and add, removal notices with the schedules and
  workspaces that still use a model, and new-version swap/keep-old with Undo.
- Wired the picker into the message field, a new conversation and its dialog,
  the workspace default tile, and the schedule's own and fallback model. The
  schedule saves `thinking` / `fallback_thinking` through the opt-in schedule
  contract and shows the level on the schedule rows.
- The pen in the picker opens `/settings/ai?from=view#models`; closing the
  Models page returns to the conversation or to AI settings. The conversation
  view and its draft stay mounted under Settings, so the draft survives.
- Added texts in Finnish, English, Japanese, Simplified and Traditional
  Chinese, the Explain cards (`QM01`-`QM04`), the experimental feature card,
  and settings search rows. Refreshed the generated agent UI reference.
- Reviewed the picker and Models page against the chosen prototype in a
  temporary harness using the production components and tokens: 1440, 900 and
  390 px, light and dark, Finnish and English, with long model names and
  twenty listed models, and with keyboard focus/open/close paths. Fixed the
  differences found: panel placement and height, table column alignment,
  narrow all-models rows, initial selected row/level card, level row fit,
  keeping the current level on swap, and the conversation-only level note.
  Screenshots are under
  `~/.local/state/oh-conductor/shots/quick-model-choice/`.

## Proof

Ran and passed:

- `npx tsc --noEmit` and `biome check --error-on-warnings` for all touched
  files.
- `npx vitest run` for `quickModelList.test.tsx`, `QuickModelPicker.test.tsx`,
  `schedules.test.ts`, `PiModels.test.tsx`, `PiModelSelector.test.tsx`,
  `Account.test.tsx`, `settingsIndex.test.ts`, `catalogs.test.ts`,
  `languages.test.tsx`, `finnishScan.test.ts`, `unitScan.test.ts`,
  `ExplainMode.test.tsx`, `useDraftModelChoice.test.tsx` (344 tests passed).
- `npx vitest run` for `App.test.tsx`, `conversations.test.tsx`,
  `NewWorkspacePage.test.tsx`, `StartPageRead.test.tsx`,
  `useReadingPosition.test.tsx` (59 tests passed).
- The new schedule thinking test was run against the previous
  `schedules.ts` client and failed (`uncertain` instead of `ok`, missing the
  thinking field and opt-in header); it passes with the new client.
- `./scripts/test-focused.sh --area web` was attempted; it first reported the
  stale agent UI reference (refreshed), then ran the full web unit suite under
  heavy host load (load average ~49) with 29 failures in 11 unrelated suites
  (for example `FileViewer.test.tsx`, `GitLabConnection.test.tsx` timeouts);
  those two passed when rerun alone (15 tests). The focused suites listed
  above all pass on this branch.

## Limits

- Committed browser/Playwright specs for the new switch were not added; the
  layout check above was a temporary harness against the production
  components, not the full host page, and no axe audit was run with the switch
  on.
- The quick picker replaces the named surfaces (message field, new
  conversation, workspace default, schedules, Models page). Continuation,
  recovery and recap pickers still use the existing selectors; the problem
  statement named them but the issue's implementation scope listed the five
  surfaces above.
- The drag-to-reorder handle supports pointer dragging and press-to-show
  arrows; auto-scrolling while dragging near the list edge is not implemented.
- This branch depends on the browser contract types and client from
  `@own-model-list`; it must be rebased onto `main` after that lands.

## Decisions for later review

- **Fresh read before every edit**: every change reads the list, applies the
  change to that fresh copy, and writes the whole list; nothing is written from
  a stale render. Alternative: optimistic local edits sent as diffs. Chosen
  because another computer can edit the list and the contract has one full PUT
  per change.
- **Undo as a restoring PUT**: add/drop/reorder/level/swap keep the previous
  entry list and Undo writes it after another fresh read; keep-old Undo sends
  `forget_old`. Alternative: a daemon undo endpoint. Chosen because the
  contract offers only PUT and the preference actions.
- **Provider mounted inside `PiModelsProvider`**: the shared list context lives
  beside the Pi model catalog provider and is created only when the feature is
  on (so off means no `/pi/model-list` reads). Alternative: another provider in
  the App shell; chosen to keep the shell edit small and make the feature gate
  one place. The Claude sign-in read is also gated by the switch.
- **Schedule default rows stay inside the quick panel**: the schedule's own
  model keeps its inherited-default row and the fallback keeps "no fallback"
  in the same panel, saving the chosen level with the model. Alternative:
  reuse the old two-step list; chosen to keep one picker and the schedule's
  own level.
- **Feature text search label**: the experimental row is labelled "Pikavalinta"
  in Finnish so searching "malli" keeps existing default/recap ordering; its
  synonyms still include "malli" and "mallit".
- **Visual check without a live host**: a temporary local harness mounted the
  production provider, picker and Models page with synthetic catalog/routes
  data, rather than a synthetic Open Habitat host, so the screenshots prove
  layout, tokens, contrast and keyboard behaviour but not the daemon route.
  The temporary harness was removed before commit.

## First places for a reviewer

1. `web/src/app/quickModelList.tsx` — fresh-read-before-write, undo closure
   behaviour and concurrent action serialization.
2. `web/src/components/QuickModelPicker.tsx` — picker panel levels vs. list
   default level, new-version swap/keep actions, and the page's keyboard/drag
   reordering and focus handling.
3. `web/src/app/ScheduleModelSetting.tsx` and `SchedulesPage.tsx` — saved
   `thinking` / `fallback_thinking` and disabled chat-only/conflict rows.
4. `web/src/components/Account.tsx` — `/settings/ai?from=view#models` return
   path and Settings search row visibility behind the switch.
5. Explain cards and the four new locale catalogs for wording fit, especially
   Japanese and Chinese.

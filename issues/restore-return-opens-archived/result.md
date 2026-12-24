# Returning after a restore can open an archived conversation: result

## What changed

- `web/src/app/App.tsx` now records the confirmed restore's return intent
  (`from` view and conversation `route`) in `restoreReturn` before calling
  `navigate(route)`. A layout effect clears it once the location leaves the
  view where Restore was pressed.
- When a newer archive is accepted (including one pressed while the restored
  conversation route is still transitioning in), `changeArchive` cancels that
  pending return by navigating back to `from` with replace + `flushSync`, and
  the newer archive's notice stays in place.
- The archive/restore queue preserves the last direction in order, so the
  newer archive reaches the host after the restore instead of being dropped.
- Added a deterministic browser regression in
  `web/tests/archive-last-press.spec.ts` that fires the list-card Archive click
  as the restore return's `pushState` occurs.

## Proof

- The browser regression was observed to fail before this change: the final
  URL was the archived conversation (`/agents/...`) instead of the workspace
  list. With the change it passes: the URL stays on the workspace, the archive
  notice stays visible with Restore enabled, no error appears, and the host
  snapshot reports the conversation archived.
- The old `history.pushState` hook also demonstrates the click lands while the
  restore's route change is under way rather than after a settled return.
- Focused checks: `./scripts/test-focused.sh --area web` passed (biome check,
  typecheck, 329 Vitest files / 2864 tests). Browser specs
  `archive-last-press`, `archive-immediate`, `archive-uncertain-refusal`,
  `archive-quick-succession` and `rail-archive` passed (17 tests, 2 workers).

## Limits

- Cancelling the return uses `navigate(from, { replace: true })` after the
  return navigation has already pushed its conversation entry. That replaces
  the conversation entry with the list view, so `history.length` can contain a
  second list entry and one Back press can appear to do nothing. The
  alternative of popping with `navigate(-1)` is asynchronous and could let the
  pending React transition commit the archived conversation first.
- The same host idle-Pi stop race noted in
  `issues/archive-again-press-ignored/result.md` can refuse the final archive
  with `writer_conflict` on a live idle conversation; the browser regression
  uses quiet synthetic histories.

## Decisions for later review

- **Cancel with `replace` + `flushSync` instead of an asynchronous history
  pop.** Alternative: `navigate(-1)` to remove the pushed conversation entry.
  Why: the cancel must happen in the same turn the newer archive is accepted,
  before the pending route transition can commit the archived conversation;
  the duplicate history entry is the smaller cost.
- **Only cancel when the current view is the restore's target or its origin.**
  Alternative: always navigate to `from` when cancelling. Why: if the person
  has already moved somewhere else, a newer archive must not yank them back to
  an older view.

## Review

Independent finder review by Claude Fable 5.2 (`claude-fable-5-2`, finder call
`8df9f9d239fd4843a7d954a90dd9de3d`, recorded as
`2026-12-24-llm-review-archive-last-press`). No must-fix findings. The
duplicate-history limit and guard were adjudicated locally; the repeated-press
test and queue/failure notes are in the sibling issue's result.

# Result

A schedule's Model and Fallback lists now save on pick. Clicking or tapping a
row, or pressing Enter or Space on it, saves the choice at once and closes the
list; the row shows the new model immediately. The separate Save button is
gone. Default and *No fallback* choose the same way. Moving with arrow keys
only changes the highlighted selection, and a press outside the list or Escape
closes it without changing the stored choice. A failed save keeps the list open
with the reason and returns the selection to the model that is really stored.
Metered billing stays on the row and in the list, and the same-subscription
warning is now also shown on the fallback row.

The shared `ModelListPicker` gained an optional `onActivate` callback: other
users keep their staged selection unchanged. Explain mode lost the Save card
(SR14), its waiting rule moved to the model-choice panel (SR15), and SR15/SR16
now say that choosing saves at once while closing does not change the choice.
Unused Save texts were removed in Finnish, English, Japanese, Simplified
Chinese and Traditional Chinese, and the generated UI references were
refreshed. Added an `[Unreleased]` changelog entry.

## Proof

- `web/src/components/ModelListPicker.test.tsx` fails before the change (the
  activation callback is never called) and passes after it; it covers pointer
  click, Enter/Space, arrow movement without activation, and the automatic row.
- `schedule-fallback.spec.ts` new cases fail before the change (a press outside
  leaves the list open) and pass after it: 12 tests at 1440 and 390 px in
  Finnish and English, with mouse, touch, keyboard, press outside, Escape, a
  failed save and both model and fallback changes.
- `scheduled-runs.spec.ts`: 7 tests pass after updating the paused-schedule,
  default-model and Explain-mode flow for immediate saving. One combined run
  of both specs at two workers hit a 30-second timeout in that spec's
  `runWith` wait; rerunning the spec alone passed 7/7.
- Focused web checks (`scripts/test-focused.sh --area web`): biome and
  typecheck clean; after rebasing onto main, 333 files / 2933 tests passed.
  One earlier rerun had an unrelated timeout in
  `src/app/useReadingPosition.test.tsx`, which passed alone (23 tests).
- Screenshots from the matrix run are in
  `~/.local/state/oh-conductor/shots/schedule-model-saves-on-pick/` at 1440 and
  390 px in Finnish and English (plus dark Finnish).
- Review: focused self-review of the final diff; no external review was called
  for this local UI interaction change.

## Limits

- Browser evidence is the synthetic host fixture, not a live installation or
  human touch-device trial.

## Decisions for later review

- Shared picker activation is opt-in through `onActivate`, and pointer clicks
  are detected on the row label with `event.detail > 0` so keyboard arrow
  clicks (which have no pointer press) do not save. Alternative: make every
  picker user commit on pick. Rejected to keep other users' staged selection
  and look unchanged, as the prototype round `quick-model-choice` owns the
  list's own design.
- A failed save leaves the list open, resets the checked row to the stored
  model and shows the reason inside the list. Alternative: optimistically move
  the row and roll it back. Rejected because a row must never assert a save
  that did not happen.
- The schedule page now fetches the workspace's inherited default alongside the
  schedule so the row can show the same-subscription warning even when the
  schedule uses the default model. Alternative: only show that warning while
  the picker is open. Rejected because the issue requires the information to
  remain after choosing.
- Explain mode's waiting action moved from the removed Save button to the
  model-choice panel, so choosing while explaining waits instead of saving by
  accident. Alternative: leave picks live in Explain mode. Rejected because
  choosing is now a lasting action.

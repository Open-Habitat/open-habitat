# Result: a stale reading anchor no longer undoes a wheel step

`useReadingPosition.restoreAnchor` used the saved row offset without checking
whether the scroll position from which it was measured was still current. If a
resize got to the feed after the wheel movement but before `onScroll` captured
the new place, the restorer treated the wheel's movement as row drift and
wrote it back. In the Chromium reproduction the feed moved from 400 to 520 px
and returned to 400 px. This happened both after reloading the settled
conversation and immediately after its tall reply appeared, without a panel
width change or sparse-history recovery.

The in-memory anchor now records the scroll offset at its measurement. A
restore at a different offset leaves the new position alone so `onScroll` can
save it. Shrinking content that clamps the scroll position is still a layout
change. Explicit navigation and the stored row key and offset used for reload
are unchanged.

## Verification

- `tall-reply-scroll.spec.ts` uses a real wheel and a several-screen synthetic
  reply with code blocks; it controls ordering by delaying the scroll
  notification while a block grows. Both cases failed on the original code;
  20 repeats per case passed on the fixed bundle (40 cases total).
- All 14 cases in `conversation-return.spec.ts` and `reply-view-file.spec.ts`
  passed. They cover reload at the same place, explicit search navigation,
  following at the end, and recovery of sparse history after a live turn.
  Recovery could trigger a restore through a render, but is not necessary for
  the reproduced failure. Neither the since-away hook nor history recovery
  was changed.
- All six cases in `lab-conversation-scroll.spec.ts` passed, including live-tail
  following and short wheel and touch gestures away from the end.
- The focused web checks passed: lint, type checking and 2,571 unit and
  component tests.
- Focused self-review and a targeted review by GPT-6 Astra found no remaining
  defect in the changed scroll path. The scope is client DOM positioning: no
  session behavior, contract, daemon state, or authority changed.
- The synthetic ordering reproduces the reported motion, not the exact browser
  scheduling of the original recording. Synthetic test and review evidence is
  under `/var/tmp/agent-keep/tall-reply-scroll-snaps-back/`.

## Decisions for later review

- Treat a changed scroll offset, other than a browser clamp at the end, as a
  new place. A fixed wheel timeout would block legitimate layout correction
  after a completed scroll and could expire during a long gesture. The scroll
  offset comparison doesn't need to guess how long the reader is scrolling.
- Keep the panel's independent width/hide restorer unchanged. Its trigger was
  absent in the reproduction, and preserving line position on reflow is a
  different job from holding a native row during a vertical resize.

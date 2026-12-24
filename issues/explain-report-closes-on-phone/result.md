# Result: the explain card's report stays open

An open report on an explain card now keeps its card and draft when the part
it explains scrolls out of view or is re-rendered away. Sending it keeps the
sent confirmation too; only sending, closing or Esc ends the report. The
following (unpinned) card still leaves with its part.

## What closed the card

Two things met in the phone case:

- In `ExplainMode`, `find()` required the explained part to be visible; when
  it scrolled away, `setTarget(null)` unmounted the card, even while its
  report was pinned and had a draft.
- The test raced the conversation. `answered()` waited only for the stage
  toggle while the synthetic Pi was still finishing its reply. The live
  conversation leaves its tail only on a reader's own gesture, and
  `scrollIntoViewIfNeeded` with a bare `touchmove` without touch coordinates
  did not register one. A later lazy render could then restore the old bottom
  and scroll the pointed message out of view while the test was tapping.

The recorded failure on this branch before the fix was 1 of 9 repeats with
three workers (the issue recorded 4 of 9 at filing).

## Proof

- **Unit, fails without the fix:** `ExplainMode.test.tsx`, "a pinned report
  keeps its card and draft when its part scrolls out or goes", saw the card
  disappear after the part scrolled out before the change. It now covers
  scrolling out, removal from the document and the sent confirmation.
- **Browser, fails without the fix:** the phone case scrolls the feed under
  the open report and asserts the card (`data-card="K01"`) and draft remain;
  before the change it failed waiting for the card (5 s).
- **Required repeats:** the named phone case passed 30 of 30 and then 60 of
  60 with three workers on the final code.
- **Touched specs:** `lab-explain-mode.spec.ts` and `lab-explain-follow.spec.ts`
  passed 28 of 28 with two workers (focused runner's 60 ms reply jitter).
- **Web checks:** `scripts/test-focused.sh --area web`: biome, typecheck and
  329 files / 2878 tests passed after the rebase onto main.

## Limits

- No live installation or real phone browser was used; the browser proof is
  Chromium mobile emulation against the synthetic host and Pi. No manual
  iPhone/Android check was made.
- The first full web run also hit a timing failure in the unrelated
  `useReadingPosition.test.tsx` read-only stream case under parallel load; it
  passed when run alone and in every full rerun after the final edits.

## Decisions for later review

- **Hold the pinned report in `ExplainMode`.** Choice: keep the last target's
  card id and element for an open report or its sent confirmation, and dim
  without a hole when the part is no longer visible. Alternative: scroll or
  keep the part on screen, or copy the draft elsewhere. Holding keeps the
  person's card and words local to the mode until they send or close it,
  without changing what scrolling does for a following card.
- **Make the phone test scroll as a reader.** Choice: `answered()` waits for
  `data-reply-kind="final"`, and `readerScrollsTo()` sends a touch gesture with
  coordinates before scrolling and lets two frames pass so the scroll event
  records the new place before a lazy render can restore the old bottom.
  Alternative: make every programmatic test scroll count as a reader scroll,
  or freeze lazy renders. The feed's rule that a reader's own gesture stops
  following is right; the test was missing that gesture and its settle.
- **Review level: self-review.** The change is an in-component UI state hold
  plus browser-test timing; no authority, session, contract or data boundary
  changed.

# Result: the explain card's report stays open

An open report on an explain card now keeps its card and draft when the part
it explains scrolls out of view or is re-rendered away. Sending it keeps the
sent confirmation too; only sending, closing or Esc ends the report. The
following (unpinned) card still leaves with its part.

## What closed the card

The phone case raced the synthetic turn. `answered()` waited only for the
turn's stage toggle, while the synthetic Pi was still streaming its final
reply. That reply's history update ran the feed's follow-to-end scroll, which
moved the person's message out of view while the test was tapping its card.
Playwright's `scrollIntoViewIfNeeded` does not count as a reader's scroll, so
the feed still considered itself at the tail. In `ExplainMode`, `find()` saw
the target no longer visible and `setTarget(null)` unmounted the card, even
when its report was pinned and had a draft.

The recorded failure on this branch before the fix was 1 of 9 repeats with
three workers (the issue recorded 4 of 9 at filing).

## Proof

- **Unit, fails without the fix:** `ExplainMode.test.tsx`, "a pinned report
  keeps its card and draft when its part scrolls out or goes", saw the card
  disappear after the part scrolled out before the change. It now covers
  scrolling out, removal from the document and the sent confirmation.
- **Browser, fails without the fix:** the phone case scrolls the feed under
  the open report and asserts the card (`data-card="K01"`) and draft remain;
  before the change it failed waiting for the card (5 s). The case also waits
  in `answered()` for the settled final reply, so the test holds the fixture
  transition it depends on.
- **Required repeats:** the named phone case passed 30 of 30 with three
  workers.
- **Touched specs:** `lab-explain-mode.spec.ts` and `lab-explain-follow.spec.ts`
  passed 28 of 28 with two workers (focused runner's 60 ms reply jitter).
- **Web checks:** `scripts/test-focused.sh --area web`: biome, typecheck and
  329 files / 2864 tests passed.

## Limits

- No live installation or real phone browser was used; the browser proof is
  Chromium mobile emulation against the synthetic host and Pi. No manual
  iPhone/Android check was made.
- The first full web run also hit a timing failure in the unrelated
  `useReadingPosition.test.tsx` read-only stream case under parallel load; it
  passed when run alone and in the full rerun after the final edits.

## Decisions for later review

- **Hold the pinned report in `ExplainMode`.** Choice: keep the last target's
  card id and element for an open report or its sent confirmation, and dim
  without a hole when the part is no longer visible. Alternative: scroll or
  keep the part on screen, or copy the draft elsewhere. Holding keeps the
  person's card and words local to the mode until they send or close it,
  without changing what scrolling does for a following card.
- **Wait for the turn's final reply in the test helper.** Choice: `answered()`
  waits for `data-reply-kind="final"`. Alternative: make the programmatic
  scroll count as a reader scroll, or keep the synthetic reply short.
  `scrollIntoViewIfNeeded` is not a person's gesture, and the feed's rule that
  a reader's own scroll stops following is right; the test was missing its
  final fixture transition.
- **Review level: self-review.** The change is an in-component UI state hold
  plus browser-test timing; no authority, session, contract or data boundary
  changed.

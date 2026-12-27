# Result

The phone Explain fixture now actually scrolls the conversation away from its
live tail, observes the non-tail position with the target still in view, and
keeps every tap, report and pinned-report assertion. No product change was
needed; an unpinned card still leaves when its target is no longer visible.

## Cause

`readerScrollsTo` dispatched a synthetic touch sequence and relied on
`scrollIntoViewIfNeeded`, which does nothing when the target is already
visible. Geometry logging showed the first call leaving the feed at its tail
(`scrollTop 50`, `max 50`, gap 0) with the target already visible. The
synthetic gesture did not move the feed either, so no non-tail scroll was
observed and a later layout could return the feed to its tail and close the
unpinned card while the test aimed at its report.

## Fix

After dispatching the coordinate-bearing touch events, move the stream to its
top, require the measured gap from the tail to be greater than 2, require the
target to be fully in the viewport, let two animation frames pass, and require
the non-tail gap to remain. The phone test's first and second taps, the K01
card, report, draft-preservation and pinned-survives-scroll assertions are
unchanged.

## Proof

- Concurrent-load run: the phone case passed 20 of 20 repeats with
  `OH_BROWSER_WORKERS=2` in the lab suite while the ordinary suite ran
  `browser-conversation.spec.ts` and `thread-fill.spec.ts` 20 repeats each
  with 4 workers, 60 ms reply jitter and seed `53120a0380f6cd85` under the
  same suite lock. Both suites exited 0: lab 20 passed, ordinary 40 passed.
- Before the fix, the same phone case's geometry showed the first
  `readerScrollsTo` leaving the feed at the live tail; the test passed once
  alone, consistent with the reported load-dependent race.

## Limits

- Synthetic Chromium mobile emulation against the synthetic lab host only; no
  real phone or live installation was used.

## Changelog

None; test-only fixture synchronization.

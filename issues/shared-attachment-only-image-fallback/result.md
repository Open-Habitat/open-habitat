# Result

The assertion could wait for an offscreen image that history intentionally had not fetched. `web/tests/multiplayer.spec.ts` now brings the row into view for each reader, then checks the image is in the viewport, has the original bytes, decodes, and shows without a Load control. The application and its media paging are unchanged.

## Proof and limits

- The original assertion passed a local Chromium replay at 1440px and 390px with one worker and normal reply timing (`OH_REPLY_DELAY_MS=0`). The reported gate failure was not reproduced in that unforced replay.
- The first local browser attempt stopped in setup because the pinned Pi SDK fixture was missing. `scripts/prepare-pi-test-deps.sh` restored the fixture before the replay.
- Controlled red: at 1440px wide, the owner was reading earlier history in a shorter viewport before the captionless drop. The third row had the same image placeholder as the gate snapshot; it was below the feed and the original assertion timed out. Scrolling that same row into view rendered the exact sent PNG without a resend, reload, or Load action. The released run's viewport position was not captured, so this reproduces the symptom and its cause under controlled conditions rather than proving the released run's exact scroll position.
- The existing `HistoryView.test.tsx` cases for revision changes on sent pictures and a multi-chunk image both passed.
- After rebasing onto main, both focused Chromium cases passed at 1440px and 390px. They exercised the picker, paste, and captionless drop and checked both the owner and sender. Biome passed on the touched spec. The release environment still needs its own rerun; no installation was touched.

Focused Chromium selection (both widths):

```sh
OH_REPLY_DELAY_MS=0 OH_BROWSER_WORKERS=1 ./scripts/test-focused.sh --area browser \
  --spec multiplayer.spec.ts --tag 'participant images use'
```

## Decisions for later review

- Use the viewport as the precondition of the browser assertion rather than making media fetches eager, increasing timeouts, or pressing a load control. The contract is that a small sent image displays when read, without a click. Normal offscreen deferral and large-block paging must remain unchanged.

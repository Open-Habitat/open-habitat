# Keep the sent message in place when the work strip closes

## Investigation

A live direct reply has a work strip above its text. A saved reply without work has no summary there. The saved reply gets a wider gap after the sent message, but that gap does not replace the full height of the live strip and its grid gap. A following view moves the earlier text down by the net loss, without any resize of the reading area.

## Change and proof

Before the fix, the extended browser check failed at both 1440 × 900 and 390 × 844. In each trace the work strip was 24 px tall, the transcript lost 16 px, and the sent bubble fell 16 px with the offer absent and the reading area unchanged. On the scrollable transcript it fell once when the strip disappeared and again when the existing short rebuild hold expired.

The existing reading-position hook now measures the distance from the preceding row to the streamed reply, then keeps only the missing part of that distance before the saved reply. The sent bubble and reply moved **0 px** across all sampled settling frames at both sizes, and also in a short reopened conversation that did not scroll. The waiting-offer check still passes; the two holds can coexist and release together. All 16 cases in `web/tests/next-waiting-row.spec.ts` passed. After rebasing again, the desktop, phone, short-thread and wake checks passed three times each. Type checking and all 50 focused reading-position and turn component tests passed on that base.

## Other settlement paths

The 1280 × 900 audit sampled every animation frame, including after the ordinary short rebuild hold had expired.

- **Tool call:** the summary replaced the work strip without a downward frame. **Stop:** the stop row lifted the text 22 px; it did not fall.
- **Provider error:** a separate strip appeared below the saved error before the live run ended. Its disappearance dropped the bubble 49 px. Do not retain a blank strip below the error; fix that transition separately in @error-settlement-extra-work-strip-fall.
- **Queued follow-up:** the same-tab probe with a delayed native delivery showed no fall. When the follow-up was queued from another tab, the composer card disappeared before the next message arrived, and the original prompt and reply fell 71 px. The work strip and transcript height did not change on that frame. Both focused queue checks passed; the footer jump is filed separately in @queued-followup-footer-fall.
- **Agent-started wake:** the transcript kept its height when the work strip settled, but the wake chip disappeared earlier and the entire reading area and text dropped 35 px. Filed separately in @wake-footer-falls-after-settlement.

These are synthetic Chromium runs. No live installation, real phone or other browser engine was used.

## Decisions for later review

- Keep the measured loss in the space before the reply, where it occurred. Adding it at the end of the transcript, as with the waiting offer below the text, would keep the sent bubble still but move the reply up. Keep release and positioning in the existing reading-position code rather than having the work strip write a scroll offset.
- Do not reserve a place in advance or use the timed rebuild hold: the former adds an empty row while waiting, and the latter only delays the fall. Measure the rendered strip and let the next send, later content or the reader's own navigation release the space.

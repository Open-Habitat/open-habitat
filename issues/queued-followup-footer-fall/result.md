# Result

The reading-position code now uses the actual viewport gain when any row between the transcript and the field closes on its own. It keeps the text still across the gap between the queue update and delivery of the queued prompt. The subsequent prompt releases the temporary space; no queue-state callback is involved.

## Proof and limits

`web/tests/next-waiting-row.spec.ts` queues the message in a second tab so the following reader sees the server's actual queue-to-history ordering. The trace witnesses the queue card before and after the handoff, holds the measured 71 px at 1440 CSS pixels and 79 px at 390, and shows no downward frame at either width. A long transcript scrolled to an earlier message also checks that the reader is not brought back to the end. See `issues/error-settlement-extra-work-strip-fall/result.md` for the common review and limits.

## Decisions for later review

- **Keep only the net loss in the rendered layout.** Reserving a fixed queue-card height or waiting for the queue's native event would depend on card contents, width and event order. Reopening the available area or rendering new text consumes the existing space rather than stacking a second hold.

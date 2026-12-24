# Result

Fixed in `60b035ed2`, in the test only.

Each page's key press and each clock step are now followed by a wait for the host's accepted answer to the report they send; after the step, that is a report with `idle_ms` over five minutes. Before the step the test also waits until the page has had no read of the session or the conversation list under way for 1.5 seconds. The two cases about the most recently used device wait for the key-press reports as well.

## Proof

- Old test with one page's five-minute report held for six seconds: failed 10 of 10 with the first page held and 10 of 10 with the second. The repaired reports wait passed 20 of 20 under the same holds.
- Old cases about the most recently used device with the second page's reports held for four seconds: failed 5 of 5 each.
- With only the reports wait, the case still failed 2 of 20 ordinary repeats. In a logged series of 16, the page stayed silent exactly in the runs where it had reported an aborted list read as a lost connection.
- That state forced (list read held across the step, event stream reopening delayed): 10 of 10 failed without the wait for reads. With it 9 of 10 passed; the tenth stopped in the proof's own set-up, waiting for a list read that never started, before the repaired steps.
- Final test, all three cases, 20 repeats each with 0–60 ms reply delays: 60 of 60 passed. `npm run check` and `npm run typecheck` passed.

## Limits

The wait for reads is a quiet period, not a lock: a read that starts between the wait and the clock step could still be aborted. None did in the repeats.

## Decisions for later review

- The test waits for quiet before the clock step. The alternative was to step past the four-second settling window afterwards, but nothing on the page shows reliably that it has recovered.
- The product is unchanged. A real page that loses its connection also treats replies in the first four seconds after recovery as old news; that is the documented intent of the settling window in `attentionSound.ts`.

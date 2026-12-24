# Result

Fixed in `b8c03c48c`, in the test only.

After pressing Restore, the test now waits for the restore's own request and for the page to return to the conversation before it starts the next round. It also compares the full order of requests, archive and restore in turn three times, and not only their number.

## Proof

- Old test with the second archive's reply held as described: failed 5 of 5. Four runs gave expected 4, received 5; one gave the same error a round earlier, expected 2, received 3.
- Old test with each request counted 400 ms late: failed 5 of 5. Repaired test: 10 of 10 passed.
- Old test with every archive's reply held for one second: failed 5 of 5. Repaired test: 10 of 10 passed.
- With the browser's CPU slowed four times, the old test failed 4 of 12, each time at the missing Restore button. Waiting only for the restore's request still failed 5 of 20. The final test passed 20 of 20.
- Final test at normal speed: 20 of 20 passed, and 5 of 5 after the rebase. `npm run check` and `npm run typecheck` passed.
- No extra request is sent: every passing run recorded exactly three archives and three restores, in turn.

## Limits

The CPU load was the browser's own slowdown, not other programs competing for the machine. The whole browser suite was not run.

## Decisions for later review

- The test waits for the message field to come back as the sign that the page has returned. The address was the alternative, but it can change before the page does.
- The product is unchanged. Two faults found on the way are filed as `archive-again-press-ignored` and `restore-return-opens-archived`. Fixing them here was the alternative; neither loses data, and neither caused the wrong count.

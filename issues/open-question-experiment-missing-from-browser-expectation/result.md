# Result

`web/tests/settings-experimental.spec.ts` now expects `open-question-pages` as the 16th active experiment. The same test checks that each active card is visible and off by default, retired cards are absent even with saved choices, the region count is exact, and Axe finds no violations in the existing scan scope. No product behavior changed.

The local Chromium baseline reproduced the release failure at the final count: 15 expected, 16 received. With the fix, all five cases in `settings-experimental.spec.ts` passed with one worker and reply jitter disabled. The targeted inventory case also passed after rebasing onto the newer main tip.

The full release gate and the held-VM rerun are outside this worker's verification.

## Decisions for later review

Keep the spec's explicit active and retired lists and add `open-question-pages` to the active list. Deriving the expectation from the production catalog, or loosening the count, would let an unintended catalog change pass without a corresponding review of the Settings contract.

# Result

The regression case holds the open conversation’s pre-send idle status read. The separate notification lookup that begins after Send is answered only with a real accepted/active status at a newer journal position. Snapshot replies are held during the interval: snapshot reconciliation can invalidate that lookup before the browser applies it, which would prevent the test from reaching the stale-reply assertion at all.

Once the header paints working, the test delivers the old reply and observes the queued refresh without letting that refresh’s result mask a failure. The frame checks still require `process → working`, with no late movement of the header or transcript. The desktop layout stays fixed throughout; the phone layout may lose the process chip’s own row at the transition, but must be stable on either side.

## Verification

- The focused header-status spec passed all seven cases.
- 60/60 stress cases passed: 30 each at 1280 and 390 CSS pixels, in one Chromium with two workers, `OH_CPU_THROTTLE=2`, reply jitter up to 250 ms, and seed `82719c76012a18f8`. Six more passed (three at each width) at the release trace’s 4× CPU throttle with the same jitter and seed. Test and assertion timeouts were unchanged.
- Temporarily removing the store’s stale-status guard made both widths fail the frame assertion with `process → working → process`. The guard was restored; there are no product changes.
- `scripts/test-web-fast.sh` passed with one Vitest worker: 366 files, 3,302 tests. Type checking also passed after the fixture changes.
- The standalone test commit applies cleanly to the `v0.8.0` tree. It does not need the issue commit.

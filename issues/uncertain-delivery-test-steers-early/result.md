# Result

**The test was wrong; the product is right.**

**What changed.** The helper shared by the three cases in `web/tests/uncertain-delivery-recheck.spec.ts` now waits until the host reports the first turn as settled and the page shows its final reply without a Stop button. Only then does it send the message whose `/send` fails.

**Proof.**

- With the first `/send` held for 1.5 seconds and the first turn kept working, the old helper failed 12 times out of 12 at the missing warning. The second message went out as `POST …/steer` each time. The repaired helper passed 12 out of 12 under the same hold, and the message went out as `POST …/send`.
- The repaired file passed 20 repeats of its three cases, and 20 more with the page's CPU slowed four times and replies delayed by up to 250 ms.
- `npm run check` and `npm run typecheck` pass.

**No second send.** After a 503 with an unreadable receipt, the page posted the message once, through three checks, a reload and a restart of the daemon. This held both when the message had not reached the host and when it had; in the latter case native history showed it once. In the code, only a request that got no answer at all is repeated, and a lost message is sent again only after the host answers that it does not know it. Both use the same command ID.

**Other tests.** The browser specs that intercept `/send`, `/steer` or `/follow_up` were read for the same gap and none has it: they send the first message of a conversation, wait for the turn's final reply or settled status, or intercept all three requests.

**Limits.** The failed release run left a page snapshot but no request log. That its message took the same `/steer` path is concluded from the identical failure and page state under the hold. The added CPU load was the browser's own throttling, not a loaded host.

## Decisions for later review

- **Wait for the end of the first turn, not intercept `/steer` too.** Answering `/steer` with 503 would also bring up the warning, but the test would then sometimes check a queued message instead of a direct send.
- **No permanent test with the first `/send` held.** It would only guard the test's own waiting; the recipe is in the issue.

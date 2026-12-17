# Investigation result

The clean gate's retained call log shows Retry lose actionability and detach during the click, and its final DOM snapshot shows Connected and the original workspace. The gate did not retain a trace or screenshot for this case. A separate synthetic traced run forced the failing order: leave the outage in place until the stale banner is visible, restore the routes, wait for a successful EventSource response and for the banner to clear, then run the original Retry click. The trace shows the aborted EventSource and probe, then an automatic EventSource 200 and snapshot 200 before the click timed out. No draft, send or active turn is involved in this case.

This is a test race, not a connection state defect. The journal schedules a retry after the failed probe. If that retry opens the stream, the banner leaves after the normal recovery hold. The old test assumed Retry would remain clickable after removing both failures. The new assertion waits for the real stream and a cleared banner, then verifies that the same document still shows the workspace. It applies the same ordering to the other passive recoveries in the spec. The manual failure assertion presses Retry while the event route is still blocked and requires a snapshot 503. Successful manual reconnect is exercised separately in `reconnect-recovery.spec.ts`, where the fixture only allows reads to recover on the click. A held real snapshot replaces the delayed fixture mode in the slow-recovery case: that mode delays the snapshot but returns 404 for the stream, so it cannot prove full recovery. No product code or deadlines changed.

## Verification

- The original click failed with automatic recovery forced to finish first. The revised case passed with the same ordering and the existing deadlines.
- The full resilience spec passed 200/200 on release candidate `67e44c781` with this test patch, six Chromium workers pinned to four CPUs, and the locked Playwright 1.65.0 / Chromium 158. All 2,704 candidate web unit and component tests passed. The production web build, TypeScript, and Biome on the changed spec passed.
- The failing case passed a further 20/20 with six workers pinned to four CPUs and 4× renderer throttling during recovery, without changing deadlines. The spec has no built-in renderer throttle. An exploratory whole-page 4× run missed during sign-in, before the outage, so this diagnostic isolates the phase that used to race.
- The resilience, reconnect, outbox, and composer batch passed 34/35 on the integration branch, including all outbox and composer cases. The unchanged manual daemon-restart case missed once at Playwright's `clock.pauseAt` (before the outage was injected); it passed 3/3 in isolation.
- With the separate outbox fix `2aebd242a` also applied to the release candidate, the resilience and outbox specs passed 15/15 together.

This is focused verification, not a clean release gate.

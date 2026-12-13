# Result: automatic recovery beat the test's Retry click

The release gate saw Retry become disabled and detach before Playwright pressed
it. A focused reproduction under contention captured the same action log. The
failing run first had a 503 from the browser's snapshot request and two 404s
from the event endpoint. After the fixture started restoring discovery, the
browser opened the event stream (HTTP 200 at +446 ms) and received a fresh
snapshot (HTTP 200 at +531 ms). The Retry click still timed out at +5.14 s; the
trace shows no dispatched click, and at timeout no connection banner remained
and the verified workspace was still present.

The fixture's `error` scenario also refuses new event streams. Returning it to
`ready` restores both endpoints. A scheduled stream reconnect can start while
Playwright waits for a stable, enabled button. The button goes pending during
connection; on open, the app requests a snapshot and lets the notice disappear
once recovery holds. The disappearance in the reproduced failure was not loss
of a recovery path while still disconnected.

## Decisions for later review

- Assert automatic recovery here rather than requiring a manual click after
  restore. During the outage the spec checks that the stale notice and verified
  workspaces stay visible even after the fixture removes one directory. After
  restore it requires a successful browser snapshot, the removed workspace to
  leave the rail, the other workspace to stay, and no connection banner. The
  catalog change shows the UI applied fresh discovery; checking just for the
  absence of `stale` could pass while still reconnecting. Manual Retry is still
  exercised by other cases in the file. No production behavior changed.
- Remove the screenshot from this case: it asserted nothing and concurrent
  repeats wrote to the same path. The failing trace retains the UI evidence.

## Verification

- Instrumented baseline: 20 repeats, eight workers pinned to six CPUs,
  Chromium CPU throttled 4×, 0–100 ms reply jitter (seed `discovery-retry`).
  13 passed, one reproduced the Retry race, and six timed out before the outage
  at the initial signed-in workspace assertion. The latter are not evidence of
  this race.
- An initial fix that inspected the response body via Playwright passed 17/20;
  three runs could not retrieve the body from Chromium despite the successful
  response. The final spec checks that the browser applies a changed native
  catalog instead of reading the body's bytes out of DevTools.
- Final focused case: 20/20 passed with eight workers pinned to six CPUs,
  Chromium CPU throttled 2× and 0–100 ms reply jitter (seed `discovery-retry`).
- With two workers, the focused case passed 3/3 repeats and the full
  `resilience-states.spec.ts` passed 10/10 cases.
- Focused web static checks, typecheck, and unit/component suite passed:
  2,571 tests in 298 files.
- Focused self-review: the diff changes one test only, not product delivery,
  reconnection, authority, daemon or contract behavior. No live verification
  or full release gate was run by this worker.

Logs and the reproduced failing trace: `/var/tmp/agent-keep/discovery-retry-gate-race/`.

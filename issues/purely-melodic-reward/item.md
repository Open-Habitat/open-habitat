---
created: 2026-12-13
updated: 2026-12-14
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: observed while verifying release browser-gate fixes
source_ref: taskfleet:01m9q3mqwskqhmftz25294bpap/observed:snapshot-transport-retry-pending
originating_run: 01m9q3mqwskqhmftz25294bpap
originating_run_kind: spinoff
preparation: ready
lane: test-reliability
closed: 2026-12-14
---

# Snapshot transport retry case can wait on a pending retry button until timeout

## Description

`browser-conversation.spec.ts` › `@browser-conversation snapshot transport failure leaves editor mounted and retry works` fails intermittently on main (aa22e1166), with no local changes: 1 of 10 runs (`--repeat-each 10 --workers 2`, `OH_REPLY_DELAY_MS=60`). In a 140-case focused run with two workers it failed once as well.

Failure: after the test unroutes the failing `/api/v1/events*` and `/api/v1/snapshot` handlers, `getByTestId('connection-retry')` stays `aria-disabled="true"` / `data-pending="true"` until the 30 s test timeout. The element is then detached and re-rendered, and the click never lands. The retry control apparently stays pending on an in-flight attempt that began while the routes still failed, so the retry this case covers is not offered to the person within the timeout.

Not yet diagnosed whether the product (a pending retry that never settles after a transport failure) or the test (it clicks before the in-flight attempt has settled) is at fault. A full gate can fail on it at random.

Reproduce: `OH_REPLY_DELAY_MS=60 npx playwright test tests/browser-conversation.spec.ts --grep 'snapshot transport failure leaves editor mounted' --repeat-each 10 --workers 2` under `scripts/browser-suite-lock.py`.

## Triage analysis

**Verdict:** Confirmed browser-test race, not a stuck product retry.
**Severity:** Normal for gate reliability: a healthy recovery can fail the
case and block a gate. No stuck connection, extra user action, or lost draft
was observed. **Affected area:** The snapshot-outage case in
`web/tests/browser-conversation.spec.ts`, at the transition from simulated
outage to manual retry.

**Reproduction:** On `ac1c65612`, the unmodified synthetic Chromium case
failed 2 of 10 repeats with two workers and 0–60 ms reply jitter. In both
failing traces the locator initially found an enabled button but could not
click it before automatic reconnect began. The event stream returned 200
within about 35 ms of the click attempt starting, and a snapshot returned 200
within about 200 ms. The pending button detached about 2.5 s into the click
attempt; Playwright spent the remaining test budget waiting for a button that
was no longer there. The notice was gone and the draft was still in the
editor at timeout. A controlled check held the automatic stream attempt,
then let it succeed while the click waited: the pending button disappeared
without a click and the draft survived in both repeats. The three existing
explicit-retry and progress/failure cases in `reconnect-recovery.spec.ts`
also passed twice each.

**Cause and reachability:** The test waits for a visible outage notice, then
checks the draft and removes both fault routes before it clicks. That does
not hold recovery: the notice grace is 2.5 s and the journal's first
transport backoff is 3 s. Automatic reconnect can reach the now-healthy
host while Playwright waits for a stable, enabled button.
`ConversationJournal.connect()` reports `connecting` for either kind of
attempt. `App.tsx` retains the last banner state through the two-second
recovery hold (`connectionNotice.ts`), and `Status.tsx` renders Retry as
pending in that state. The same automatic recovery is reachable when a real
connection returns, but it has already done what the person would have asked
Retry to do. The journal also has an eight-second handshake watchdog if
headers never arrive; that path did not fire in these traces.

**Minimum remedy:** Change only the test. Pause browser backoff, step the
clock through notice grace, and keep both simulated failures in place until
the actual enabled Retry click. Then observe a successful snapshot and
stream, advance through the notice hold, and check that the draft is unchanged.
`web/tests/reconnect-recovery.spec.ts` already uses this ordering after
`9fe3ec17e` and waits for in-flight route handlers before removing them
(`92fecbbc1`); neither fix changed this case. Waiting for visibility or
enablement after unroute, forcing the click, or raising the timeout does not
establish that the click caused recovery.

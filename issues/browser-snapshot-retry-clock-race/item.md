---
created: 2026-12-24
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: release-gate
source_ref: taskfleet:01majx3kacfvacvn5zhkt9bkpk/gate4:browser-snapshot-retry-clock-race
originating_run: 01majx3kacfvacvn5zhkt9bkpk
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: e33b6a02d
  summary: 'test: give the snapshot retry clock room to pause'
---

# Snapshot retry browser test can pause its clock in the past

## Description

The Chromium case `web/tests/browser-conversation.spec.ts:2776` (snapshot transport failure leaves editor mounted and retry works) failed in the clean gate on `7b2e64ce30903`. The error was `clock.pauseAt: Cannot fast-forward to the past`. The call fails before the outage routes are armed, before Retry is clicked, and before any assertion about recovery.

The fixture calls `page.clock.install()` with a running clock, then samples Node's current wall time with `new Date()` for a separate `pauseAt` command. The browser clock keeps advancing during the test-to-browser round trip. If it has passed that sampled timestamp by the time the command is processed, Playwright rejects it as a backward jump. Scheduling contention makes the gap larger; it does not change product behavior.

Use a common explicit time anchor: install with the clock 30 seconds behind the pause target, then pause at the target. Keep the existing assertions: the editor retains the draft while the outage is active; Retry performs successful snapshot and event-stream reads; the notice clears after recovery. Keep the separate conversation status and reconnect checks unchanged.

## Comments

### 2026-12-24T06:05:58Z · @release-driver

Held VM: the unmodified test passed 3/3 on the release candidate. With only the clock fixture changed, it passed 20/20 alongside six CPU load processes. The test still asserts draft preservation, successful snapshot and event-stream reads on Retry, and a cleared notice. Eight existing connection cases, the controlled reconnect with its next status reply held, and six status/reconnect unit tests passed as well. The original gate receipt was not changed.

## Resolution

### 2027-01-02T00:06:16Z · @issuectl

Already fixed on main by e33b6a02d, which anchors the snapshot retry clock instead of sampling wall time.

---
created: 2026-12-01
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: v0.1.11 clean gate failure
source_ref: taskfleet:01m8sq9jf84hsdf3n3xbtht778/gate-finding:context-ring-outage-timing
originating_run: 01m8sq9jf84hsdf3n3xbtht778
originating_run_kind: spinoff
lane: v0111-gate-fixes
lane_seq: 4
preparation: ready
closed: 2026-12-02
---

# context-ring spec too tight for the outage episode's recovery after b7d2d2ff6

## Description

`web/tests/context-ring.spec.ts:34` ("the ring follows Pi's usage, compaction and reload") became flaky with b7d2d2ff6 ("one network outage shows one calm notice"): its 5 s default expectation at line 145 is shorter than the recovery path after the simulated outage sometimes takes.

## Observed

v0.1.11 release gate on e1593f85e (clean CCX43 VM): failed in the full suite with `Expected: "after" / Received: "compacting"` at line 145. On the idle held VM:

- e1593f85e, focused: 1 of 3 single runs failed; `--repeat-each=6 --workers=1`: 2 of 6 failed.
- Same tree with b7d2d2ff6 reverted, `--repeat-each=6`: 0 of 6 failed.
- e1593f85e with line 145's timeout raised to 60 s and timed, 8 runs: all passed; the ring reached "after" in 0.87–1.39 s in six runs and 5.93–5.94 s in two.

## Why it is the test

The spec simulates an outage (`setOffline` plus aborting events/snapshot/history/status) while Pi compacts, then unroutes and expects the ring to show "after" within the default 5 s. Since b7d2d2ff6 the connection state owns an outage episode (2.5 s grace, 2 s hold after recovery, dependent reads settled only after the episode, stream probe on unanswered reads). Recovery now sometimes lands on a second, roughly 6 s path. The page does recover every time; the spec's 5 s assumption predates the episode timing.

## Fix

Either give the post-outage expectation a timeout that covers the episode's hold and probe (with a comment naming them), or make the test end the outage the way the journal expects (e.g. trigger the browser online event / wait for the frame banner to clear) before asserting. Also check whether ~6 s is the intended worst case for the ring after an outage; if not, that becomes a product follow-up.

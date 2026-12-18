---
created: 2026-12-17
updated: 2026-12-18
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Repeatable Chromium release gate observation
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/archive-refusal-lost
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
closed: 2026-12-18
commits:
- hash: 67e44c781
  summary: Commit archive departure before dispatch
---

# Archive refusal can disappear after leaving for the workspace

## Description

Two AMD64 clean gates for the same product tree failed `web/tests/archive-uncertain-refusal.spec.ts:15`, “archive refusal shows in the workspace it left for and stays there.” The browser navigated to the workspace after pressing Archive but never displayed `archive-error` within 15 seconds (line 62). The scenario stubs a refusal and purposely holds rendering open under CPU throttling. If this path is reachable outside the harness, a person could leave their conversation thinking it was archived even though the archive was refused.

Find whether the expected notice was lost, arrived too late, or the synthetic route sent a different result. Preserve the refusal, persistence, and workspace-local assertions. Do not waive this result without a concrete test-only cause.

## Investigation

The unchanged `1dc7fb9a0` spec passed 12/12 on local AMD64 with the candidate's locked Playwright 1.65.0 and Chromium 158, six workers sharing four CPUs and the original 20× CDP throttle. This is not a clean release gate. The same symptom was recorded before the Playwright upgrade and also resisted a loaded focused rerun (`0d5199216`). The existing fix for scoping to React's previous render (`8729089fa`) is already in the candidate; the two gate reports do not show whether the browser finished the refusal or whether the app lost it.

`197a3cd20` instruments the fixture without waiting on transport before asserting the notice. It checks the archive POST's exact conversation and workspace, the 409 and the exact destination, and reports interception, response status and response completion if the original notice assertion fails. It keeps the 15-second deadline, persistence and client-side scope checks. This passed 6/6 against the candidate product and 6/6 on main plus the test change with the locked browser and four CPUs. No production change, root-cause claim or gate waiver.

Forcing six workers onto two CPUs caused overall 60-second test timeouts, including runs where Chromium had already finished the 409. It did not yield an isolated 15-second notice failure. In a scratch-only rerun with the overall case budget raised to 120 seconds and the notice deadline still 15 seconds, 6/6 passed. This distinguishes the locally induced case-budget exhaustion from the gate symptom; it does not justify raising the checked-in timeout.

## Comments

### 2026-12-17T15:53:28Z · @agent

The third full clean gate failed on this case alone; the lab suite, Go/contracts and packaging all passed. On that same controlled machine, the pinned Chromium rerun with the transport-only diagnostic change passed 6/6 in isolation. The original full-gate failure did not collect enough transport evidence to distinguish late transport from dropped feedback, so this is not classified as a test defect and no waiver was used. No release was cut.

## Resolution

### 2026-12-18T06:05:11Z · @issuectl

Fixed in v0.1.21: the archive now commits the departure before dispatching the write. The focused case reproduced the old ordering and verified workspace-scoped refusal; the exact tagged tree passed the full clean gate on December 17, 2026.

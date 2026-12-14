---
created: 2026-12-14
updated: 2026-12-14
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Clean release gate, Chromium on a synthetic server
source_ref: taskfleet:01m9ttjd0rgr9d1my3f84frdyk/release-gate:server-release-dismiss-escape
originating_run: 01m9ttjd0rgr9d1my3f84frdyk
originating_run_kind: spinoff
---

# Release details can stay open after hiding a notice and pressing Escape

## Description

## What happened

In the v0.1.19 clean Chromium gate on `a86534b1f`, the administrator's experimental release-details dialog stayed open after hiding a release and pressing Escape. The subsequent attempt to check for a new release timed out: the Retry button was visible and enabled, but the modal overlay, including its confirmation that the notice was hidden, intercepted the clicks. The failure is `web/tests/server-release.spec.ts:85` at the Retry click (line 174). The Go/contracts, packaging, lab browser and other ordinary browser cases passed.

## Why it matters

An administrator using the keyboard should be able to leave the modal after hiding a release and use the underlying maintenance page again. The test visits the phone-width maintenance page, restores a previously hidden notice, reopens details, hides the release and presses Escape. The product removes the pressed Hide control on confirmation; check where focus goes before concluding whether this is lost keyboard input in the product or a missing synchronization in the test. The separate Close control was not tested after this failure.

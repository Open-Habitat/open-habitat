---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: normal
provenance: test
source_ref: taskfleet:01maks22gg26psttkqm5bk3rsw/gate-rerun:automatic-footer-space-retention-can-be-missed
originating_run: 01maks22gg26psttkqm5bk3rsw
originating_run_kind: spinoff
---

# Automatic footer closure witness can sample before layout settles

## Description

One of 20 held-VM reruns of Chromium `@settlement-frames an unregistered row closes (390)` failed after the fixed-title fixture removed the previous title-wrap failure. This failure is in the later automatic footer-row removal at `next-waiting-row.spec.ts`: `closed.retained` was 0 rather than the measured 66 px removed.

The frame trace is unambiguous: reply top 636 → 702, stream bottom 678 → 744, `scrollTop` stayed 0, title/viewport top and transcript height did not change, both synthetic footer rows were removed automatically, and the retained space stayed 0. No user action was supposed to mark this removal as explicit. The first-exchange phase passed in the same execution. This is a separate witness from the title-wrap artifact and the attachment/queue restore behavior.

Find why the reading anchor was not retained: distinguish fixture synchronization or frame collection from product timing. Preserve the negative control and the fast user-driven removals. Do not paper over a real 66 px fall by waiting longer or increasing the threshold.

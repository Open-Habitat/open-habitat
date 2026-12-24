---
created: 2026-12-22
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01madaevp2v97b93btmgrdanwh/release-reading-position-observer-order
originating_run: 01madaevp2v97b93btmgrdanwh
originating_run_kind: spinoff
closed: 2026-12-24
commits:
- hash: cfc729c4820c1d96d70de90eeac2a96b8928109c
  summary: Observe the read-only rows before paint
---

# Release web checks race the read-only history resize observer

## Description

The v0.1.23 candidate clean gate failed on `web/src/app/useReadingPosition.test.tsx`, case `holds a read-only reader’s row when rows finish rendering later`. The simulated row grows by 60 px, but scrollTop stayed 147 instead of reaching 207. React then reported that the ResizeObserver mock had already been removed when the effect tried to mount. Five focused runs on the same VM passed; that does not resolve the effect-ordering question. Establish whether a real reader or only the fixture can act before the observer is ready, and repair the actual ordering. The release requires a fresh clean gate and cannot waive a web-unit failure.

## Resolution

### 2026-12-24T04:21:23Z · @issuectl

The landed product ordering and browser regression remain on main. The unit test passed ten focused runs and caught the old passive subscription in a disposable copy.

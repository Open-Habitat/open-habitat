---
created: 2026-12-10
updated: 2026-12-10
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: v0.1.14 r4 release gate failure
source_ref: taskfleet:01m9efdban06rbbfkf97x01wvc/gate-r4:warm-return-command-catalog
originating_run: 01m9efdban06rbbfkf97x01wvc
originating_run_kind: spinoff
closed: 2026-12-10
---

# Warm conversation return refetches the slash command catalog

## Description

The v0.1.14 r4 ordinary browser gate recorded a GET to the held conversation commands endpoint on return to a loaded window. The catalog prefetch is tied to the composer mount, even though the window and its existing data are retained.

## Resolution

### 2026-12-09T22:59:49Z · @issuectl

Fixed and verified in the worker branch; see result.md.

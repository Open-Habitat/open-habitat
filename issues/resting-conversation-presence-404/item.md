---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Installed-product usability test
source_ref: taskfleet:01makskwjtxzrvv7nfp0wcnf5w/lab-finding:18
originating_run: 01makskwjtxzrvv7nfp0wcnf5w
originating_run_kind: spinoff
preparation: ready
---

# Stop publishing presence for an ordinary resting conversation

## Description

Leave a resting conversation open. The page sends presence requests that return 404 repeatedly. Publish presence only where the corresponding presence resource exists.

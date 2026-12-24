---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Installed product lab test
source_ref: taskfleet:01maksks131m9hj9css7hhzegm/lab-finding:9
originating_run: 01maksks131m9hj9css7hhzegm
originating_run_kind: spinoff
preparation: ready
---

# Host doctor does not identify unit overrides or metadata-only differences

## Description

## Observed
On an installed test site, add a drop-in for `open-habitat-iron.service` or `open-habitat-daemon@.service`. Host doctor reports only “system services” and directs the operator to unrelated units. Changing only a managed unit file’s mode to 0600 yields an empty content diff.

## Expected
Name each unit and offending path, with a runnable command showing that difference. Report actual and expected ownership and mode when bytes do not explain the discrepancy.

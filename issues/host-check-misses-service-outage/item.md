---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Installed product lab test
source_ref: taskfleet:01maksks131m9hj9css7hhzegm/lab-finding:8
originating_run: 01maksks131m9hj9css7hhzegm
originating_run_kind: spinoff
preparation: ready
---

# Host diagnostics miss outages of services people depend on

## Description

## Observed
On an installed test site, stop `open-habitat-iron.service` with systemctl. Both `open-habitat doctor --host --json` and `open-habitat host check --json` still report ready, while messages to agents fail.

## Expected
Both commands flag unavailable service paths, identify affected users or features, and give the exact recovery command without activating cold services during inspection.

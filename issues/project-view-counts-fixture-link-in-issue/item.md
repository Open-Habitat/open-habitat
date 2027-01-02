---
created: 2026-12-27
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Observed while validating the product repository
source_ref: taskfleet:01matg9nnk8sa6ydfch33hmwq1/project-view-counts-fixture-link-in-issue
originating_run: 01matg9nnk8sa6ydfch33hmwq1
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# A fixture link in an issue breaks Project View validation

## Description

Project View validation failed at `505cda0d4`. The editor-preview issue put a synthetic Markdown link inside an inline-code example; the validator mistook it for a repository link and reported a missing target. Reproduce at that commit with `python3 scripts/validate-project-view.py`. The example was reworded in `b4dda02a8`, so the immediate gate now passes. Inline-code examples should not be mistaken for navigation links.

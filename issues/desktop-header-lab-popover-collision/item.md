---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: fixed
priority: high
provenance: release-gate
source_ref: taskfleet:01maj5mxejx1rgy7h3gmzy2b1k/lab-desktop-header-popover
originating_run: 01maj5mxejx1rgy7h3gmzy2b1k
originating_run_kind: spinoff
preparation: ready
closed: 2026-12-23
---

# Desktop header lab test matches the editor path picker

## Description

At 1280 px, the desktop-header lab test fails while measuring whether the conversation actions menu fits in the viewport. The blank editor opens its path picker automatically, so the shared `.ah-popover` selector matches both surfaces and Playwright refuses to measure either one in strict mode. This blocks the v0.1.24 release gate despite the picker behaving as intended.

## Acceptance Criteria

- [x] The desktop-header lab test measures only the conversation actions popover, without changing when the editor picker opens.

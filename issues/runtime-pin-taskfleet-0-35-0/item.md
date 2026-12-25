---
created: 2026-12-24
updated: 2026-12-25
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:taskfleet@0.35.0
disposition_note: Superseded by @taskfleet-0360-pin (Taskfleet 0.36.0 pin; 0.35.0 skipped)
disposition_reason: superseded
closed: 2026-12-25
closed_by: audit
---

# Runtime pin: taskfleet 0.35.0 is available (pinned 0.34.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `taskfleet` (github:Open-Habitat/taskfleet)
- Pinned on main: 0.34.0 in `runtime/core/artifact-lock.json`
- New stable release: 0.35.0, published 2026-12-24
- Release: https://github.com/Open-Habitat/taskfleet/releases/tag/v0.35.0
- Supersedes the earlier finding for taskfleet@0.26.1, taskfleet@0.33.0.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Resolution

### 2026-12-25T04:10:27Z · @audit

Superseded by @taskfleet-0360-pin, which pins Taskfleet 0.36.0 and skips 0.35.0.

---
created: 2026-12-13
updated: 2026-12-13
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:taskfleet@0.26.1
lane: runtime-pins
lane_seq: 79
preparation: ready
closed: 2026-12-13
disposition_note: The core runtime advances directly to Taskfleet 0.27.0 for the worker model resolver.
disposition_reason: superseded
---

# Runtime pin: taskfleet 0.26.1 is available (pinned 0.26.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `taskfleet` (github:Open-Habitat/taskfleet)
- Pinned on main: 0.26.0 in `runtime/core/artifact-lock.json`
- New stable release: 0.26.1, published 2026-12-12
- Release: https://github.com/Open-Habitat/taskfleet/releases/tag/v0.26.1
- Supersedes the earlier finding for taskfleet@0.24.0.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

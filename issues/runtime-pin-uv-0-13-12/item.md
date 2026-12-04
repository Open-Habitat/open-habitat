---
created: 2026-12-02
updated: 2026-12-04
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:uv@0.13.12
lane: runtime-pins
lane_seq: 34
preparation: ready
closed: 2026-12-04
closed_by: runtime-pin-watch
---

# Runtime pin: uv 0.13.12 is available (pinned 0.12.13)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `uv` (github:astral-sh/uv)
- Pinned on main: 0.12.13 in `runtime/profiles/uv/artifact-lock.json`
- New stable release: 0.13.12, published 2026-12-01
- Release: https://github.com/astral-sh/uv/releases/tag/0.13.12
- Supersedes the earlier finding for uv@0.13.10, uv@0.13.9.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Resolution

### 2026-12-04T17:16:30Z · @runtime-pin-watch

Runtime pin watch: superseded.

---
created: 2026-12-18
updated: 2026-12-20
type: chore
reporter: runtime-pin-watch
status: done
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:uv@0.14.0
lane: runtime-pins
lane_seq: 101
preparation: ready
closed: 2026-12-20
---

# Runtime pin: uv 0.14.0 is available (pinned 0.13.17)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `uv` (github:astral-sh/uv)
- Pinned on main: 0.13.17 in `runtime/profiles/uv/artifact-lock.json`
- New stable release: 0.14.0, published 2026-12-17
- Release: https://github.com/astral-sh/uv/releases/tag/0.14.0
- Supersedes the earlier finding for uv@0.13.15, uv@0.13.17, uv@0.13.9.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

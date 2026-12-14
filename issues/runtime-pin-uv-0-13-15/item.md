---
created: 2026-12-12
updated: 2026-12-14
type: chore
reporter: runtime-pin-watch
status: open
priority: normal
labels:
- runtime-pin
- runtime-pin:bump-prepared
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:uv@0.13.15
lane: runtime-pins
lane_seq: 77
preparation: ready
---

# Runtime pin: uv 0.13.15 is available (pinned 0.12.13)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `uv` (github:astral-sh/uv)
- Pinned on main: 0.12.13 in `runtime/profiles/uv/artifact-lock.json`
- New stable release: 0.13.15, published 2026-12-12
- Release: https://github.com/astral-sh/uv/releases/tag/0.13.15
- Supersedes the earlier finding for uv@0.13.14, uv@0.13.9.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-14T11:00:22Z · @runtime-pin-watch

The automatic bump stopped before landing (run 01m9t2j9dscrmfe2vgdcs8n06m, status failed); its prepared work and result are left for the conductor.

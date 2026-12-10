---
created: 2026-12-09
updated: 2026-12-10
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:code-server@4.149.1
lane: runtime-pins
lane_seq: 58
preparation: ready
closed: 2026-12-10
closed_by: runtime-pin-watch
---

# Runtime pin: code-server 4.149.1 is available (pinned 4.146.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `code-server` (github:coder/code-server)
- Pinned on main: 4.146.0 in `runtime/profiles/editor/artifact-lock.json`
- New stable release: 4.149.1, published 2026-12-09
- Release: https://github.com/coder/code-server/releases/tag/v4.149.1
- Supersedes the earlier finding for code-server@4.145.2, code-server@4.146.0, code-server@4.149.0.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Resolution

### 2026-12-10T17:15:55Z · @runtime-pin-watch

Runtime pin watch: superseded.

---
created: 2026-12-06
updated: 2026-12-10
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:gog@0.48.3
lane: runtime-pins
lane_seq: 50
preparation: ready
closed: 2026-12-10
closed_by: runtime-pin-watch
---

# Runtime pin: gog 0.48.3 is available (pinned 0.48.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `gog` (github:openclaw/gogcli)
- Pinned on main: 0.48.0 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 0.48.3, published 2026-12-05
- Release: https://github.com/openclaw/gogcli/releases/tag/v0.48.3
- Supersedes the earlier finding for gog@0.48.0, gog@0.48.1, gog@0.48.2.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Resolution

### 2026-12-10T17:15:55Z · @runtime-pin-watch

Runtime pin watch: superseded.

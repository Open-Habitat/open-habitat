---
created: 2026-12-24
updated: 2026-12-24
type: chore
reporter: runtime-pin-watch
status: done
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:gog@0.51.0
lane: runtime-pins
lane_seq: 119
preparation: ready
closed: 2026-12-24
---

# Runtime pin: gog 0.51.0 is available (pinned 0.50.1)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `gog` (github:openclaw/gogcli)
- Pinned on main: 0.50.1 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 0.51.0, published 2026-12-24
- Release: https://github.com/openclaw/gogcli/releases/tag/v0.51.0
- Supersedes the earlier finding for gog@0.48.0, gog@0.48.1, gog@0.48.2, gog@0.50.1.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

---
created: 2026-12-25
updated: 2027-01-02
type: chore
reporter: runtime-pin-watch
status: testing
priority: normal
labels:
- runtime-pin
- runtime-pin:reconciled-already-pinned
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:gog@0.52.0
lane: unlaned
preparation: ready
---

# Runtime pin: gog 0.52.0 is available (pinned 0.51.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `gog` (github:openclaw/gogcli)
- Pinned on main: 0.51.0 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 0.52.0, published 2026-12-24
- Release: https://github.com/openclaw/gogcli/releases/tag/v0.52.0
- Supersedes the earlier finding for gog@0.48.0, gog@0.48.1, gog@0.48.2, gog@0.50.1, gog@0.51.0.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2027-01-02T04:30:30Z · @runtime-pin-watch

Runtime pin watch: already-pinned. Keeping status testing and scheduling unchanged for the conductor.

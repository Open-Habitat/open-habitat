---
created: 2026-11-23
updated: 2026-12-02
type: chore
reporter: runtime-pin-watch
status: open
priority: normal
labels:
- runtime-pin
- runtime-pin:bump-prepared
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:gog@0.48.1
lane: runtime-pins
lane_seq: 19
preparation: ready
---

# Runtime pin: gog 0.48.1 is available (pinned 0.48.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `gog` (github:openclaw/gogcli)
- Pinned on main: 0.48.0 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 0.48.1, published 2026-11-16
- Release: https://github.com/openclaw/gogcli/releases/tag/v0.48.1
- Supersedes the earlier finding for gog@0.48.0.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-02T20:31:32Z · @runtime-pin-watch

The automatic bump stopped before landing (run 01m8w4hrqa9b1rmw8p9ejcbkrv, status failed); its prepared work and result are left for the conductor.

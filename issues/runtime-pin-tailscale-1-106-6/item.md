---
created: 2026-12-15
updated: 2026-12-17
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:tailscale@1.106.6
lane: runtime-pins
lane_seq: 85
preparation: ready
closed: 2026-12-17
closed_by: runtime-pin-watch
---

# Runtime pin: tailscale 1.106.6 is available (pinned 1.106.5)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `tailscale` (github:tailscale/tailscale)
- Pinned on main: 1.106.5 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 1.106.6, published 2026-12-15
- Release: https://github.com/tailscale/tailscale/releases/tag/v1.106.6
- Supersedes the earlier finding for tailscale@1.104.7, tailscale@1.106.4.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Resolution

### 2026-12-16T22:46:33Z · @runtime-pin-watch

Runtime pin watch: superseded.

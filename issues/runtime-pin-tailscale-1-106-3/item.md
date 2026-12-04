---
created: 2026-12-03
updated: 2026-12-04
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:tailscale@1.106.3
lane: runtime-pins
lane_seq: 40
preparation: ready
closed: 2026-12-04
closed_by: runtime-pin-watch
---

# Runtime pin: tailscale 1.106.3 is available (pinned 1.104.7)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `tailscale` (github:tailscale/tailscale)
- Pinned on main: 1.104.7 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 1.106.3, published 2026-12-02
- Release: https://github.com/tailscale/tailscale/releases/tag/v1.106.3
- Supersedes the earlier finding for tailscale@1.104.7.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Resolution

### 2026-12-04T08:00:30Z · @runtime-pin-watch

Runtime pin watch: superseded.

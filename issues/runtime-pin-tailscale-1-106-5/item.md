---
created: 2026-12-12
updated: 2026-12-14
type: chore
reporter: runtime-pin-watch
status: done
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:tailscale@1.106.5
lane: runtime-pins
lane_seq: 74
preparation: ready
closed: 2026-12-14
---

# Runtime pin: tailscale 1.106.5 is available (pinned 1.104.7)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `tailscale` (github:tailscale/tailscale)
- Pinned on main: 1.104.7 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 1.106.5, published 2026-12-11
- Release: https://github.com/tailscale/tailscale/releases/tag/v1.106.5
- Supersedes the earlier finding for tailscale@1.104.7, tailscale@1.106.4.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

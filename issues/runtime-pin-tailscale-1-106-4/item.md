---
created: 2026-12-04
updated: 2026-12-17
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels:
- runtime-pin
- runtime-pin:bump-prepared
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:tailscale@1.106.4
lane: runtime-pins
lane_seq: 47
preparation: ready
closed: 2026-12-17
disposition_note: Covered by the 1.106.6 Linux runtime pin.
disposition_reason: superseded
superseded_by: runtime-pin-tailscale-1-106-6
---

# Runtime pin: tailscale 1.106.4 is available (pinned 1.104.7)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `tailscale` (github:tailscale/tailscale)
- Pinned on main: 1.104.7 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 1.106.4, published 2026-12-04
- Release: https://github.com/tailscale/tailscale/releases/tag/v1.106.4
- Supersedes the earlier finding for tailscale@1.104.7, tailscale@1.106.3.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-10T19:30:40Z · @runtime-pin-watch

The automatic bump stopped before landing (run 01m9gkh6v0j4qnp61926scg4ga, status failed); its prepared work and result are left for the conductor.

### 2026-12-17T12:58:38Z · @intake

Obsolete: Covered by the 1.106.6 Linux runtime pin. (superseded by runtime-pin-tailscale-1-106-6)

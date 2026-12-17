---
created: 2026-12-09
updated: 2026-12-17
type: chore
reporter: runtime-pin-watch
status: done
priority: normal
labels:
- runtime-pin
- runtime-pin:bump-prepared
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:node@22.24.0
lane: runtime-pins
preparation: ready
lane_seq: 59
closed: 2026-12-17
---

# Runtime pin: node 22.24.0 is available (pinned 22.23.5)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `node` (node:22)
- Pinned on main: 22.23.5 in `runtime/core/artifact-lock.json`, `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 22.24.0, published 2026-12-07
- Release: https://nodejs.org/en/blog/release/v22.24.0
- Supersedes the earlier finding for node@22.23.5.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-10T20:01:22Z · @runtime-pin-watch

The automatic bump stopped before landing (run 01m9gpzdpfg4c7sztxpv8bygn8, status failed); its prepared work and result are left for the conductor.

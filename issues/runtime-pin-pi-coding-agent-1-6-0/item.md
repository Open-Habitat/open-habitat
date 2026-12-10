---
created: 2026-11-23
updated: 2026-12-10
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels:
- runtime-pin
- runtime-pin:bump-prepared
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:@earendil-works/pi-coding-agent@1.6.0
lane: runtime-pins
lane_seq: 16
preparation: ready
closed: 2026-12-10
---

# Runtime pin: @earendil-works/pi-coding-agent 1.6.0 is available (pinned 1.5.2)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `@earendil-works/pi-coding-agent` (npm:@earendil-works/pi-coding-agent)
- Pinned on main: 1.5.2 in `runtime/core/package.json`
- New stable release: 1.6.0, published 2026-11-20
- Release: https://www.npmjs.com/package/@earendil-works/pi-coding-agent/v/1.6.0

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-11-24T19:14:21Z · @runtime-pin-watch

The automatic bump stopped before landing (run 01m87er69vv3vet8krfrcyt2s5, status failed); its prepared work and result are left for the conductor.

## Resolution

### 2026-12-10T09:45:39Z · @issuectl

Superseded by runtime-pin-pi-coding-agent-1-9-0, which takes Pi 1.9.0 into use.

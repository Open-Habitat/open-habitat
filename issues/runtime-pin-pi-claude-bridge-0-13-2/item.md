---
created: 2026-12-02
updated: 2026-12-10
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels:
- runtime-pin
- runtime-pin:needs-work
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:pi-claude-bridge@0.13.2
lane: runtime-pins
lane_seq: 31
preparation: pending
closed: 2026-12-10
closed_by: runtime-pin-watch
---

# Runtime pin: pi-claude-bridge 0.13.2 is available (pinned 0.12.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `pi-claude-bridge` (npm:pi-claude-bridge)
- Pinned on main: 0.12.0 in `runtime/core/package.json`
- New stable release: 0.13.2, published 2026-12-01
- Release: https://www.npmjs.com/package/pi-claude-bridge/v/0.13.2
- Supersedes the earlier finding for pi-claude-bridge@0.13.1.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-02T20:31:32Z · @runtime-pin-watch

Research verdict: needs-work; this release stays for the conductor.

## Resolution

### 2026-12-10T17:15:55Z · @runtime-pin-watch

Runtime pin watch: superseded.

---
created: 2026-12-22
updated: 2026-12-22
type: chore
reporter: runtime-pin-watch
status: open
priority: normal
labels:
- runtime-pin
- runtime-pin:needs-work
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:pi-claude-bridge@0.13.4
lane: runtime-pins
lane_seq: 114
preparation: pending
---

# Runtime pin: pi-claude-bridge 0.13.4 is available (pinned 0.13.3)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `pi-claude-bridge` (npm:pi-claude-bridge)
- Pinned on main: 0.13.3 in `runtime/core/package.json`
- New stable release: 0.13.4, published 2026-12-22
- Release: https://www.npmjs.com/package/pi-claude-bridge/v/0.13.4
- Supersedes the earlier finding for pi-claude-bridge@0.13.3.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-22T16:16:22Z · @runtime-pin-watch

Research verdict: needs-work; this release stays for the conductor.

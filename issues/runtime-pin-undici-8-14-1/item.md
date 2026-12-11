---
created: 2026-12-11
updated: 2026-12-11
type: chore
reporter: runtime-pin-watch
status: open
priority: normal
labels:
- runtime-pin
- runtime-pin:needs-work
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:undici@8.14.1
lane: runtime-pins
lane_seq: 72
preparation: pending
---

# Runtime pin: undici 8.14.1 is available (pinned 8.12.4)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `undici` (npm:undici)
- Pinned on main: 8.12.4 in `runtime/core/package.json`
- New stable release: 8.14.1, published 2026-12-04
- Release: https://www.npmjs.com/package/undici/v/8.14.1

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-11T12:45:13Z · @runtime-pin-watch

Research verdict: needs-work; this release stays for the conductor.

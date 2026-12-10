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
source_ref: runtime-pin:playwright-core@1.65.2
lane: runtime-pins
lane_seq: 32
preparation: pending
closed: 2026-12-10
closed_by: runtime-pin-watch
---

# Runtime pin: playwright-core 1.65.2 is available (pinned 1.58.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `playwright-core` (npm:playwright-core)
- Pinned on main: 1.58.0 in `runtime/core/package.json`
- New stable release: 1.65.2, published 2026-12-01
- Release: https://www.npmjs.com/package/playwright-core/v/1.65.2
- Supersedes the earlier finding for playwright-core@1.65.1.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-02T20:48:08Z · @runtime-pin-watch

Research verdict: needs-work; this release stays for the conductor.

## Resolution

### 2026-12-10T20:45:33Z · @runtime-pin-watch

Runtime pin watch: superseded.

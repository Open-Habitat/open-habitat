---
created: 2026-12-18
updated: 2026-12-18
type: chore
reporter: runtime-pin-watch
status: open
priority: normal
labels:
- runtime-pin
- runtime-pin:needs-work
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:playwright-core@1.66.1
lane: runtime-pins
lane_seq: 100
preparation: pending
---

# Runtime pin: playwright-core 1.66.1 is available (pinned 1.66.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `playwright-core` (npm:playwright-core)
- Pinned on main: 1.66.0 in `runtime/core/package.json`
- New stable release: 1.66.1, published 2026-12-17
- Release: https://www.npmjs.com/package/playwright-core/v/1.66.1
- Supersedes the earlier finding for playwright-core@1.66.0.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-18T00:46:22Z · @runtime-pin-watch

Research verdict: needs-work; this release stays for the conductor.

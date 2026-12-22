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
source_ref: runtime-pin:workmux@0.1.290
lane: runtime-pins
lane_seq: 111
preparation: pending
---

# Runtime pin: workmux 0.1.290 is available (pinned 0.1.278)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `workmux` (github:raine/workmux)
- Pinned on main: 0.1.278 in `runtime/core/artifact-lock.json`
- New stable release: 0.1.290, published 2026-12-21
- Release: https://github.com/raine/workmux/releases/tag/v0.1.290
- Supersedes the earlier finding for workmux@0.1.286, workmux@0.1.289.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-22T00:30:23Z · @runtime-pin-watch

Research verdict: needs-work; this release stays for the conductor.

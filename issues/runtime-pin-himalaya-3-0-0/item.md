---
created: 2026-12-02
updated: 2026-12-02
type: chore
reporter: runtime-pin-watch
status: open
priority: normal
labels:
- runtime-pin
- runtime-pin:needs-work
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:himalaya@3.0.0
lane: runtime-pins
lane_seq: 36
preparation: pending
---

# Runtime pin: himalaya 3.0.0 is available (pinned 2.2.1)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `himalaya` (github:pimalaya/himalaya)
- Pinned on main: 2.2.1 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 3.0.0, published 2026-11-26
- Release: https://github.com/pimalaya/himalaya/releases/tag/v3.0.0

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-02T21:21:16Z · @runtime-pin-watch

Research verdict: needs-work; this release stays for the conductor.

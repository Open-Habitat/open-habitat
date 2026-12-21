---
created: 2026-12-17
updated: 2026-12-21
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels:
- runtime-pin
- runtime-pin:needs-work
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:taskfleet@0.29.0
lane: runtime-pins
lane_seq: 98
preparation: pending
closed: 2026-12-21
disposition_note: Superseded by the staged 0.29.1 → 0.30.0 isolated-5 pin.
disposition_reason: superseded
superseded_by: taskfleet-0300-pin
---

# Runtime pin: taskfleet 0.29.0 is available (pinned 0.28.1)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `taskfleet` (github:Open-Habitat/taskfleet)
- Pinned on main: 0.28.1 in `runtime/core/artifact-lock.json`
- New stable release: 0.29.0, published 2026-12-17
- Release: https://github.com/Open-Habitat/taskfleet/releases/tag/v0.29.0
- Supersedes the earlier finding for taskfleet@0.26.1.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-17T15:15:23Z · @runtime-pin-watch

Research verdict: needs-work; this release stays for the conductor.

### 2026-12-21T07:13:35Z · @intake

Obsolete: Superseded by the staged 0.29.1 → 0.30.0 isolated-5 pin. (superseded by taskfleet-0300-pin)

---
created: 2026-12-02
updated: 2026-12-17
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels:
- runtime-pin
- runtime-pin:bump-prepared
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:workmux@0.1.286
lane: runtime-pins
lane_seq: 35
preparation: ready
closed: 2026-12-17
disposition_note: The newer issue covers the same update and records the colocated-Jujutsu blocker; neither release is shipped.
disposition_reason: superseded
superseded_by: runtime-pin-workmux-0-1-288
---

# Runtime pin: workmux 0.1.286 is available (pinned 0.1.278)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `workmux` (github:raine/workmux)
- Pinned on main: 0.1.278 in `runtime/core/artifact-lock.json`
- New stable release: 0.1.286, published 2026-12-01
- Release: https://github.com/raine/workmux/releases/tag/v0.1.286
- Supersedes the earlier finding for workmux@0.1.284.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-10T18:30:29Z · @runtime-pin-watch

The automatic bump stopped before landing (run 01m9ghsr1hxrmw4y21xnpy0349, status failed); its prepared work and result are left for the conductor.

### 2026-12-17T12:58:37Z · @intake

Obsolete: The newer issue covers the same update and records the colocated-Jujutsu blocker; neither release is shipped. (superseded by runtime-pin-workmux-0-1-288)

---
created: 2026-12-03
updated: 2026-12-13
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels:
- runtime-pin
- runtime-pin:needs-work
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:taskfleet@0.24.0
lane: runtime-pins
lane_seq: 45
preparation: pending
closed: 2026-12-13
closed_by: runtime-pin-watch
---

# Runtime pin: taskfleet 0.24.0 is available (pinned 0.21.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `taskfleet` (github:Open-Habitat/taskfleet)
- Pinned on main: 0.21.0 in `runtime/core/artifact-lock.json`
- New stable release: 0.24.0, published 2026-12-03
- Release: https://github.com/Open-Habitat/taskfleet/releases/tag/v0.24.0
- Supersedes the earlier finding for taskfleet@0.23.4.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-03T19:16:23Z · @runtime-pin-watch

Research verdict: needs-work; this release stays for the conductor.

### 2026-12-10T19:00:12Z · @agent

Qualified Taskfleet 0.26.0 with the managed-workspace launch default and the workspace model fallback. See result.md for the launch scope, synthetic trust evidence and check limitations.

## Resolution

### 2026-12-12T23:15:31Z · @runtime-pin-watch

Runtime pin watch: superseded.

---
created: 2026-12-10
updated: 2026-12-10
type: chore
reporter: runtime-pin-watch
status: open
priority: normal
labels:
- runtime-pin
- runtime-pin:needs-work
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:rclone@1.76.1
lane: runtime-pins
lane_seq: 64
preparation: pending
---

# Runtime pin: rclone 1.76.1 is available (pinned 1.76.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `rclone` (github:rclone/rclone)
- Pinned on main: 1.76.0 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 1.76.1, published 2026-12-09
- Release: https://github.com/rclone/rclone/releases/tag/v1.76.1
- Supersedes the earlier finding for rclone@1.76.0.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-10T18:00:13Z · @runtime-pin-watch

Research verdict: needs-work; this release stays for the conductor.

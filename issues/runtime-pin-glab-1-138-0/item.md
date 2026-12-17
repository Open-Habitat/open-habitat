---
created: 2026-12-10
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
source_ref: runtime-pin:glab@1.138.0
lane: runtime-pins
lane_seq: 63
preparation: ready
closed: 2026-12-17
disposition_note: Covered by the 1.140.0 runtime pin.
disposition_reason: superseded
superseded_by: runtime-pin-glab-1-140-0
---

# Runtime pin: glab 1.138.0 is available (pinned 1.130.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `glab` (gitlab:gitlab-org/cli)
- Pinned on main: 1.130.0 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 1.138.0, published 2026-12-09
- Release: https://gitlab.com/gitlab-org/cli/-/releases/v1.138.0
- Supersedes the earlier finding for glab@1.130.0, glab@1.137.0.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-11T21:31:22Z · @runtime-pin-watch

The automatic bump stopped before landing (run 01m9kdmqz6ae9pwv4psrecd6mm, status failed); its prepared work and result are left for the conductor.

### 2026-12-17T12:58:37Z · @intake

Obsolete: Covered by the 1.140.0 runtime pin. (superseded by runtime-pin-glab-1-140-0)

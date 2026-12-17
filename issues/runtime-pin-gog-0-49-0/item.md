---
created: 2026-12-10
updated: 2026-12-17
type: chore
reporter: runtime-pin-watch
status: done
priority: normal
labels:
- runtime-pin
- runtime-pin:needs-work
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:gog@0.49.0
lane: runtime-pins
lane_seq: 66
preparation: pending
closed: 2026-12-17
---

# Runtime pin: gog 0.49.0 is available (pinned 0.48.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `gog` (github:openclaw/gogcli)
- Pinned on main: 0.48.0 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 0.49.0, published 2026-12-09
- Release: https://github.com/openclaw/gogcli/releases/tag/v0.49.0

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-10T18:15:23Z · @runtime-pin-watch

Research verdict: needs-work; this release stays for the conductor.

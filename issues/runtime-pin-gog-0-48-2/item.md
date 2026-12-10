---
created: 2026-12-02
updated: 2026-12-10
type: chore
reporter: runtime-pin-watch
status: open
priority: normal
labels:
- runtime-pin
- runtime-pin:bump-prepared
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:gog@0.48.2
lane: runtime-pins
lane_seq: 30
preparation: ready
---

# Runtime pin: gog 0.48.2 is available (pinned 0.48.0)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `gog` (github:openclaw/gogcli)
- Pinned on main: 0.48.0 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 0.48.2, published 2026-11-28
- Release: https://github.com/openclaw/gogcli/releases/tag/v0.48.2
- Supersedes the earlier finding for gog@0.48.0, gog@0.48.1.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-10T17:04:22Z · @runtime-pin-watch

An automatic bump of this release stopped before landing (run 01m8w87g3kkrerfyydqz41bxzt); its prepared branch stays in the runtime pin watch's own checkout for the conductor. The note recording this earlier never reached main.

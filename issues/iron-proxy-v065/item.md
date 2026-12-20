---
created: 2026-12-20
updated: 2026-12-20
type: chore
reporter: conductor
status: testing
priority: normal
preparation: ready
lane: iron-proxy-v065
---

# Update iron-proxy to v0.65.0

## Description

Update the pinned iron-proxy runtime from v0.61.0 to v0.65.0 (`runtime/iron-proxy/pin.sh`). Upstream v0.65.0 contains the fix the maintainer has been waiting for, so no further upstream answer is expected. Treat it as an ordinary dependency update: read the upstream changes between v0.61.0 and v0.65.0, adapt Habitat's configuration and checks where they changed, and prove compatibility before the next release.

## Acceptance Criteria

- [x] `pin.sh` names v0.65.0 with a verified source digest, and the runtime build reproduces.
- [x] Upstream changes v0.61.0 → v0.65.0 reviewed; any configuration, policy or CLI change adapted.
- [x] Focused iron-related Go tests (including the destination regression) and release archive checks pass. The separate opt-in metadata check could not establish its positive control with either pin; see `result.md`.
- [x] Upgrade path from an installed v0.61.0 iron state covered (no migration project; the light route).

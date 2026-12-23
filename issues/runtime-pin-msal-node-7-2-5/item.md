---
created: 2026-12-18
updated: 2026-12-23
type: chore
reporter: runtime-pin-watch
status: done
priority: normal
labels:
- runtime-pin
- runtime-pin:bump-prepared
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:@azure/msal-node@7.2.5
lane: runtime-pins
lane_seq: 103
preparation: ready
closed: 2026-12-23
---

# Runtime pin: @azure/msal-node 7.2.5 is available (pinned 7.2.4)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `@azure/msal-node` (npm:@azure/msal-node)
- Pinned on main: 7.2.4 in `runtime/profiles/integrations/package.json`
- New stable release: 7.2.5, published 2026-12-18
- Release: https://www.npmjs.com/package/@azure/msal-node/v/7.2.5
- Supersedes the earlier finding for @azure/msal-node@7.2.2, @azure/msal-node@7.2.3.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-20T09:16:22Z · @runtime-pin-watch

The automatic bump stopped before landing (run 01ma995j6c19694vq8c2h76cbf, status failed); its prepared work and result are left for the conductor.

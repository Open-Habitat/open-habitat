---
created: 2026-11-24
updated: 2026-12-17
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels:
- runtime-pin
- runtime-pin:reconciled-already-pinned
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:@softeria/ms-365-mcp-server@0.191.0
lane: runtime-pins
lane_seq: 0
preparation: ready
closed: 2026-12-17
disposition_note: Covered by the 0.207.0 pin; Habitat retains the same scope allowlist.
disposition_reason: superseded
superseded_by: runtime-pin-ms-365-mcp-server-0-207-0
---

# Runtime pin: @softeria/ms-365-mcp-server 0.191.0 is available (pinned 0.170.1)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `@softeria/ms-365-mcp-server` (npm:@softeria/ms-365-mcp-server)
- Pinned on main: 0.170.1 in `runtime/profiles/integrations/package.json`
- New stable release: 0.191.0, published 2026-11-23
- Release: https://www.npmjs.com/package/@softeria/ms-365-mcp-server/v/0.191.0
- Supersedes the earlier finding for @softeria/ms-365-mcp-server@0.190.5.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

### 2026-11-28 · @jari (via conductor)

Bump approved.

## Comments

### 2026-12-02T19:47:27Z · @runtime-pin-watch

Runtime pin watch: already-pinned. Keeping status testing and scheduling unchanged for the conductor.

### 2026-12-17T12:59:12Z · @intake

Obsolete: Covered by the 0.207.0 pin; Habitat retains the same scope allowlist. (superseded by runtime-pin-ms-365-mcp-server-0-207-0)

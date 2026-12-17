---
created: 2026-12-17
updated: 2026-12-17
type: chore
reporter: runtime-pin-watch
status: obsolete
priority: normal
labels:
- runtime-pin
- runtime-pin:hold
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:tailscale@1.106.7
lane: runtime-pins
lane_seq: 93
preparation: pending
closed: 2026-12-17
disposition_note: 1.106.7 is Android-only; upstream stable has no Linux amd64 or arm64 tarball. Habitat takes the latest published Linux build, 1.106.6, for both targets.
---

# Runtime pin: tailscale 1.106.7 is available (pinned 1.106.5)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `tailscale` (github:tailscale/tailscale)
- Pinned on main: 1.106.5 in `runtime/profiles/integrations/artifact-lock.json`
- New stable release: 1.106.7, published 2026-12-16
- Release: https://github.com/tailscale/tailscale/releases/tag/v1.106.7
- Supersedes the earlier finding for tailscale@1.104.7, tailscale@1.106.4, tailscale@1.106.6.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Comments

### 2026-12-16T23:16:22Z · @runtime-pin-watch

Research verdict: hold; this release stays for the conductor.

### 2026-12-17T12:58:38Z · @intake

Obsolete: 1.106.7 is Android-only; upstream stable has no Linux amd64 or arm64 tarball. Habitat takes the latest published Linux build, 1.106.6, for both targets.

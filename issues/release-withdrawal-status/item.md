---
created: 2026-12-17
updated: 2026-12-21
type: feature
status: open
priority: normal
provenance: chat
source_ref: taskfleet:01ma2173nz03ygmm9275qzjdp2/release-withdrawal-status
originating_run: 01ma2173nz03ygmm9275qzjdp2
originating_run_kind: technical-decision
lane: release-runtime
preparation: ready
---

# Tell operators which published releases must no longer be installed

## Description

A published package can still verify after a serious regression is found. Sites need a warning that takes effect before a fix exists, including when a mirror still serves the package.

First part of @upgrade-chain (ADR 0051). Define and verify the release-status snapshot and trusted offline handoff. Coordinate the publication and withdrawal operations with release maintainers. Exercise withdrawal without a successor, missing entries, forged mirror data, stale or conflicting history and loss of connectivity. Keep existing installations identifiable for repair. Document what older tools cannot enforce.

## Decisions

### 2026-12-21T20:38:35Z · @jari

Jari 21.12.2026: scheduled for implementation (triage).

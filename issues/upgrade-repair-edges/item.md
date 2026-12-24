---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: obsolete
priority: normal
provenance: chat
source_ref: taskfleet:01ma2173nz03ygmm9275qzjdp2/upgrade-repair-edges
originating_run: 01ma2173nz03ygmm9275qzjdp2
originating_run_kind: technical-decision
blocked_by: ['@release-withdrawal-status']
lane: release-runtime
preparation: pending
closed: 2026-12-24
---

# Qualify a fix from both sides of a withdrawn release

## Description

After @release-withdrawal-status, let the same fix upgrade sites already on the broken release and sites still on its immediate predecessor. Neither a general list of older releases nor a forced install of the broken release solves this safely.

Implement ADR 0051 in the manifest writer, strict readers, transition selection, journal and qualification tools. Coordinate release gate and rehearsal receipts for both routes. Test exact identity on both architectures, recovery after selector change, malformed pairs and missing proof. Demonstrate that required migrations run on the direct route and that a failed rehearsal blocks publication.

## Decisions

### 2026-12-21T20:38:35Z · @jari

Jari 21.12.2026: scheduled for implementation (triage).

## Resolution

### 2026-12-24T04:34:02Z · @issuectl

ADR 0053 (@newest-release-and-doctor) replaces the route and withdrawal mechanism with direct installation and repair of observed state.

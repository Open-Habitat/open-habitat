---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: obsolete
priority: normal
provenance: chat
source_ref: taskfleet:01ma2173nz03ygmm9275qzjdp2/upgrade-chain-plan
originating_run: 01ma2173nz03ygmm9275qzjdp2
originating_run_kind: technical-decision
blocked_by: ['@upgrade-repair-edges']
lane: release-runtime
preparation: pending
closed: 2026-12-24
---

# Preview and verify every step to a named release before maintenance

## Description

After @upgrade-repair-edges, give administrators several releases behind one plan showing all transitions, service interruptions and prerequisites. Follow ADR 0051 from the named target back to authenticated installed evidence. Verify the complete download for each selected step, including reused archives, without trusting a mirror to choose versions or hashes.

Test mixed protocols, both repair routes, gaps, cycles, wrong binaries, withdrawal before approval, missing space and a corrupt late download. Refusals leave the live site and incoming release untouched. Bind the plan to this host, route, inputs and limits on what may be interrupted.

## Decisions

### 2026-12-21T20:38:35Z · @jari

Jari 21.12.2026: scheduled for implementation (triage).

## Resolution

### 2026-12-24T04:34:02Z · @issuectl

ADR 0053 (@newest-release-and-doctor) replaces the route and withdrawal mechanism with direct installation and repair of observed state.

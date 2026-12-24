---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: obsolete
priority: normal
provenance: chat
source_ref: taskfleet:01ma2173nz03ygmm9275qzjdp2/upgrade-chain
originating_run: 01ma2173nz03ygmm9275qzjdp2
originating_run_kind: technical-decision
blocked_by: ['@upgrade-chain-resume']
lane: release-runtime
preparation: pending
closed: 2026-12-24
---

# Reach a named release with one approval without installing a withdrawn release

## Description

An administrator several releases behind must repeat the public upgrade procedure for each step. If one of those releases breaks ordinary work, the next release can require installing the broken one first. A site already on it also needs a way out.

ADR 0051 settles the design. Deliver in order: @release-withdrawal-status, @upgrade-repair-edges, @upgrade-chain-plan, @upgrade-chain-resume. Demonstrate both starting points on disposable installations and a longer route with a failure and retry. The administrator sees every step and outage up front, approves once, and can tell which release last passed and whether the site is serving. No rollback or version-range inference.

## Decisions

### 2026-12-21T20:38:35Z · @jari

Jari 21.12.2026: scheduled for implementation (triage).

### 2026-12-24T04:17:34Z · @jari

(via conductor) Jari 24.12.2026: stepping through x → x+1 → x+2 is not acceptable. Direction: always install only the newest release over what is there, and a separate open-habitat doctor brings legacy state up to date. A replacement for ADR 0051 is being worked out; do not start the chain slices.

## Resolution

### 2026-12-24T04:34:02Z · @issuectl

ADR 0053 (@newest-release-and-doctor) replaces the route and withdrawal mechanism with direct installation and repair of observed state.

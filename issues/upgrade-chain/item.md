---
created: 2026-12-17
updated: 2026-12-17
type: feature
status: untriaged
priority: normal
provenance: chat
source_ref: taskfleet:01ma2173nz03ygmm9275qzjdp2/upgrade-chain
originating_run: 01ma2173nz03ygmm9275qzjdp2
originating_run_kind: technical-decision
blocked_by: ['@upgrade-chain-resume']
---

# Reach a named release with one approval without installing a withdrawn release

## Description

An administrator several releases behind must repeat the public upgrade procedure for each step. If one of those releases breaks ordinary work, the next release can require installing the broken one first. A site already on it also needs a way out.

ADR 0051 settles the design. Deliver in order: @release-withdrawal-status, @upgrade-repair-edges, @upgrade-chain-plan, @upgrade-chain-resume. Demonstrate both starting points on disposable installations and a longer route with a failure and retry. The administrator sees every step and outage up front, approves once, and can tell which release last passed and whether the site is serving. No rollback or version-range inference.

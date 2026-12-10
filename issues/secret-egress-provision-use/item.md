---
created: 2026-12-10
updated: 2026-12-10
type: task
status: done
priority: normal
provenance: conductor
source_ref: taskfleet:01m9gg3wr1k97hy8cwe1dm87zc/first-slice:secret-egress-provision-use
originating_run: 01m9gg3wr1k97hy8cwe1dm87zc
originating_run_kind: spinoff
blocked_by: ['@secret-egress-pin-iron']
lane: secret-egress
lane_seq: 2
closed: 2026-12-10
---

# Provision a separate companion use plane

## Description

## Problem
The existing broker creates the companion and a gateway-only status listener. Native tools need their own peer-checked use plane without any access to Settings or private state.

## Done criteria
- Extend ADR 0040 provisioning per [ADR 0042](../../docs/decisions/adr-0042-secret-egress-first-slice.md). Reuse the ledger and existing units; add the protected use directory, pinned person UID and lifecycle wiring. Do not expose a credential-using adapter yet.
- Exercise first provisioning and existing-binding reconciliation. Withdraw/remove/upgrade both planes before UID reuse; refuse collisions and report unavailable companions without breaking login. Update the operator template/upgrade instructions for the changes actually shipped.

## Focused checks
Run focused Go tests for `./internal/provision`, `./internal/secrets` and `./internal/host`. In disposable systemd Linux verify effective unit identities, ACLs, boot ordering, peer checks, reconciliation, revocation and no residual live listeners or agent-readable state.

---
created: 2026-12-10
updated: 2026-12-10
type: task
status: done
priority: normal
provenance: conductor
source_ref: taskfleet:01m9gg3wr1k97hy8cwe1dm87zc/first-slice:secret-egress-gateway-control
originating_run: 01m9gg3wr1k97hy8cwe1dm87zc
originating_run_kind: spinoff
blocked_by: ['@secret-egress-provision-use']
lane: secret-egress
lane_seq: 3
closed: 2026-12-10
---

# Route Settings and trusted CLI control directly to the companion

## Description

## Problem
Settings management for isolated connections cannot write to the person's daemon or reuse its own-UID CLI. The companion's existing status endpoint is not a product control route.

## Done criteria
- Land the typed, gateway-mediated contract from [ADR 0042](../../docs/decisions/adr-0042-secret-egress-first-slice.md), starting with non-secret status. Allow operations only as their adapters ship; no generic command, destination, person selection or secret read endpoint.
- Enforce authenticated binding, current admission, origin and mutation protection; separate site-admin authority. Establish trusted CLI authentication and non-secret output, without handing an agent UID management credentials. Neither the gateway nor the daemon stores a credential copy.

## Focused checks
Run focused `./internal/gateway`, `./internal/secrets`, `./internal/cli` and contracts checks. Use synthetic sessions and distinct UIDs to verify foreign, withdrawn, wrong-origin and own-UID callers are refused; assert diagnostic and status outputs carry no secret.

## Resolution

### 2026-12-10T18:47:43Z · @issuectl

Personal read-only status landed through the direct gateway control route; see result.md for checks and installation carry-over.

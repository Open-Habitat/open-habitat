---
created: 2026-12-10
updated: 2026-12-10
type: task
status: done
priority: normal
provenance: conductor
source_ref: taskfleet:01m9gg3wr1k97hy8cwe1dm87zc/first-slice:secret-egress-pin-iron
originating_run: 01m9gg3wr1k97hy8cwe1dm87zc
originating_run_kind: spinoff
preparation: ready
lane: secret-egress
lane_seq: 1
closed: 2026-12-10
---

# Build and qualify pinned iron-proxy with Habitat patches

## Description

## Problem
Stock iron-proxy is not suitable for a per-person credential service. The existing lab patch demonstrates Unix admission, but the product still needs a repeatable, qualified build that enforces the full HTTPS origin.

## Done criteria
- Follow [ADR 0042](../../docs/decisions/adr-0042-secret-egress-first-slice.md): add the exact source pin and ordered patch set under `runtime/iron-proxy/`, with digest/provenance, locked dependencies and licence/notice input. Build in the pinned runtime builder on supported release architecture; do not activate or ship a route yet.
- Carry Unix listeners with kernel UID admission and audit, safe socket lifecycle, strict port binding inside iron, and the OAuth token-source context fix. Supervision can identify fatal startup errors. Do not use built-in OAuth for a person's credentials.

## Focused checks
Bound a synthetic distinct-UID run based on `scripts/test-secret-egress.sh`: owner works; another UID is refused even if the socket is reachable; origin mismatches never receive a credential; live socket ownership and failed startup are handled safely. Verify repeated OAuth acquisition after request teardown without using real credentials. Check pin/patch drift fails the build.

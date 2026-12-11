---
created: 2026-12-10
updated: 2026-12-11
type: task
status: obsolete
priority: normal
provenance: conductor
source_ref: taskfleet:01m9gg3wr1k97hy8cwe1dm87zc/first-slice:secret-egress-static-key
originating_run: 01m9gg3wr1k97hy8cwe1dm87zc
originating_run_kind: spinoff
blocked_by: ['@secret-egress-microsoft-mcp']
lane: secret-egress
lane_seq: 5
preparation: ready
closed: 2026-12-11
closed_by: jari
---

# Ship one static-key credential route through patched iron

## Description

## Problem
A compatible HTTP tool needs to use a protected API key without obtaining the actual value; the lab did not run real Pi or Taskfleet or qualify a product route.

## Done criteria
- Ship verified pinned iron as the supervised companion child. Select one supported tool and one fixed, reviewed HTTPS route; require TLS, a live key and exact origin and route binding. Fence key generations on replace and disconnect. No generic proxy administration.
- Write/replace keys via Settings and trusted CLI (no read-back). Provide a person-owned HTTPS front, sentinel and per-process trust at exec to Pi and Taskfleet; leave other direct traffic and system trust unchanged. Document operator install/upgrade and any non-isolated legacy copies per ADR 0042 (`docs/decisions/adr-0042-secret-egress-first-slice.md`, removed).

## Focused checks
Run packaging, focused companion/launcher Go, and relevant Settings browser checks. Run bounded distinct-UID synthetic end-to-end checks with real shipped Pi, Taskfleet and CLI: no cross-user use, no credential on other origins or in outputs, closed route on control/CA/front loss, ordinary network unchanged, and old key no longer served after replacement or disconnect.

## Resolution

### 2026-12-11T09:16:40Z · @jari

Parts 1-3 landed; part 4 (per-person front) dropped. Superseded by ADR 0044; the remaining iron work is @iron-web-search-token.

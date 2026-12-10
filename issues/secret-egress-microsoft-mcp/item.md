---
created: 2026-12-10
updated: 2026-12-10
type: task
status: open
priority: normal
provenance: conductor
source_ref: taskfleet:01m9gg3wr1k97hy8cwe1dm87zc/first-slice:secret-egress-microsoft-mcp
originating_run: 01m9gg3wr1k97hy8cwe1dm87zc
originating_run_kind: spinoff
blocked_by: ['@secret-egress-gateway-control']
lane: secret-egress
lane_seq: 4
preparation: ready
---

# Move Microsoft native MCP and MSAL state into the companion

## Description

## Problem
The native cache and its decryption key are owned by the same UID as the agent. Its current encryption is not credential isolation.

## Done criteria
- Move the installed MCP child, mux and MSAL state to the companion, independent of iron. Keep existing account pins, per-connection caches, and scope. Before cutting over, preserve guarded send/delete/share via gateway-attested one-shot browser approval of the exact pending call and generation. Until that is ready the existing path remains explicitly not isolated. Keep the companion out of workspaces.
- Enable Settings and trusted CLI sign-in/status/disconnect. Persist native rotation durably; uncertain rotation requires re-sign-in. Stop and fence existing use on switch/disconnect.
- Upgrade with fresh sign-in, never copy a legacy token or re-enable its writers. Remove obsolete managed copies or label retained exceptions including legacy sync/backups, per [ADR 0042](../../docs/decisions/adr-0042-secret-egress-first-slice.md).

## Focused checks
Run focused Microsoft integration/mux and companion Go tests and the affected Settings browser specs at low concurrency. Qualify with native MCP and synthetic distinct UIDs for account switches, rotation/restart/crash, legitimate browser approval and denial, expired/replayed approvals, refused direct guarded calls, filesystem and token isolation, and partial upgrade/disconnect. Qualify one fresh provider sign-in on an approved disposable account before rollout.

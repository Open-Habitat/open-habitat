---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-machines
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
blocked_by: ['@site-rules-editor']
lane: site-rules
---

# Pause managed Tailscale nodes and explain the SSH grant left on each machine

## Description

Binary availability alone currently offers own machines. Add own_machines (default on) without granting the administrator authority over a remote computer. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Gate setup, login completion, node start and managed connections. Reconcile off for existing enabled habitat-tailscale.service units even across logout, daemon restart and reboot. Stop sessions and suppress autostart without running destructive disconnect cleanup.
- [ ] Keep node state, SSH keys and machine records. Warn before save that authorized_keys survives. Show each person the existing removal command and permit cleanup. Never edit unrelated SSH config or stop an independently managed node.
- [ ] Test enabled and inactive nodes, stale clients, boot while off, re-enable only for previously enabled nodes and explicit removal while paused using the fake user manager and tailnet.

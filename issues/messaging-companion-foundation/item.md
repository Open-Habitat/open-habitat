---
created: 2026-12-10
updated: 2026-12-10
type: task
status: open
priority: normal
provenance: chat
source_ref: taskfleet:01m9gj3pkdc3bv0y04v4za4ccm/implementation-part:messaging-companion-foundation
originating_run: 01m9gj3pkdc3bv0y04v4za4ccm
originating_run_kind: spinoff
related: ['@messaging-apps-implementation']
blocked_by: ['@secret-egress-provision-use', '@secret-egress-gateway-control']
lane: messaging-apps
lane_seq: 1
preparation: ready
---

# Build the linked messaging companion boundary with a fake adapter

## Description

ADR 0043 specifies an isolated linked device for each person. Existing integration relays cannot enforce chat selection or exact send authority if the agent UID owns the keys. Build and qualify the common boundary without a networked provider or exposed product tile. Requires the companion use/control substrate in `secret-egress-provision-use` and `secret-egress-gateway-control`.

## Done criteria

- The gateway uses the same Habitat session protections as existing integration connect flows for link management, Settings and send admission. Typed control stays gateway-only; typed use is bound to the recorded person UID through the existing daemon/stdio MCP relay pattern. Distinct fake adapters per app, staged state, supervision, typed failure states and protected policy. Prove child isolation from companion internals and sibling connectors; no raw RPC.
- Selected-chat filtering at ingest and use, bounded ephemeral text, and fail-closed account binding, policy changes and disconnect.
- A fresh authenticated owner turn authorizes one exact app/chat/text tuple; the validated relay call consumes it at most once. No model or CLI minting, automatic send or uncertain-send retry.

## Focused checks

Use `scripts/test-focused.sh --area contracts` and focused `--area go` for companion, gateway, daemon and relay callers. Run the boundary with two distinct fixture Unix UIDs and synthetic secrets: filesystem/peer isolation, normal session and ownership checks, stale permit/replay, altered payload, guest and held/queued submission rejection, duplicate admission, cancel/withdrawal races, late provider results and off-policy content. Independently review and assess before landing.

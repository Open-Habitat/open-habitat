---
created: 2026-12-10
updated: 2026-12-10
type: task
status: done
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
closed: 2026-12-10
closed_by: worker
---

# Build the linked messaging companion boundary with a fake adapter

## Description

ADR 0043 specifies an isolated linked device for each person. Existing integration relays cannot enforce chat selection or exact send authority if the agent UID owns the keys. Build and qualify the common boundary without a networked provider or exposed product tile. Requires the companion use/control substrate in `secret-egress-provision-use` and `secret-egress-gateway-control`.

## Done criteria

- The gateway uses the same Habitat session protections as existing integration connect flows for link management and Settings. Typed control stays gateway-only; typed use is bound to the recorded person UID through the existing daemon/stdio MCP relay pattern. Distinct fake adapters per app, staged state, supervision, typed failure states and protected policy. The supervised app children run as the existing companion UID and share its trust boundary; prove isolation from both person UIDs. No raw RPC.
- Selected-chat filtering at ingest and use, bounded ephemeral text, and fail-closed account binding, policy changes and disconnect.
- Sending is an ordinary tool under the recorded person UID, including native processes and tool-enabled turns. Dispatch one plain text message per valid call to a selected handle; no turn permit, approval UI or uncertain-send retry.

## Focused checks

Use `scripts/test-focused.sh --area contracts` and focused `--area go` for companion, gateway, daemon and relay callers. Run the boundary with two distinct fixture Unix UIDs and synthetic secrets: filesystem/peer isolation, normal session and ownership checks, wrong-UID sends, deselected/stale handles, canceled or replaced link attempts, late adapter results, off-policy content, and no retry after uncertain dispatch. Independently review and assess before landing.

## Agent Runs

### 2026-12-10T19:22:25Z · @worker

Adopted the offline policy and use fixture and added same-account recovery with read/send fencing and offline withdrawal. The issue stays open for Settings/session invalidation, installed socket lifecycle, daemon and relay wiring, supervised fixture children, and the integrated qualification. See result.md.

## Resolution

### 2026-12-10T20:16:13Z · @worker

Foundation integrated against a fake adapter: supervised children under the companion UID with private state, gateway Settings control with session invalidation, the installed use listener, the agent's MCP tools and a distinct-UID qualification. Pi entry registration moved to messaging-pi-entry; see result.md.

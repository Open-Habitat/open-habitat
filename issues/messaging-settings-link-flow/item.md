---
created: 2026-12-10
updated: 2026-12-10
type: task
status: done
priority: normal
provenance: chat
source_ref: taskfleet:01m9gj3pkdc3bv0y04v4za4ccm/implementation-part:messaging-settings-link-flow
originating_run: 01m9gj3pkdc3bv0y04v4za4ccm
originating_run_kind: spinoff
related: ['@messaging-apps-implementation']
blocked_by: ['@messaging-companion-foundation']
lane: messaging-apps
lane_seq: 2
preparation: ready
closed: 2026-12-10
closed_by: worker
---

# Implement shared messaging setup and chat selection against fixtures

## Description

Add only the Settings surfaces specified by ADR 0043 and prototype round 1. Without setup and selection controls a user cannot safely limit what a linked-device agent reads or revoke it. Exercise the new surfaces with the fake companion adapter; keep them hidden from production until a supported provider is enabled.

## Done criteria

- Settings › Tiedot agenteille › Viestisovellukset uses existing integration tiles and short IPRally-style dialog. Show device name, linked-device path, an unofficial-client warning and disclosure that selected chats can be read and sent to by processes under the person’s UID, including the agent and tool-enabled turns. Support QR expiry/new code/cancel and the provider-dependent same-phone fallback.
- After link, show only Settings metadata, start with no chats selected, disable group choices with a reason, and support editing the list and confirmed disconnect. Distinguish relink, unavailable and operator-action states. No panel, send permit or approval UI. Transports run under the existing companion UID; Settings never handles native device state.
- Link management and chat settings use the same Habitat session protections as existing integration connect flows. Only the initiating owner session sees transient pairing material, in a no-store response and never via ordinary status or logs. Stale attempts cannot commit a link.

## Focused checks

Run `--area contracts`, `--area web`, and `--area browser --spec <messaging-settings-spec>` through `scripts/test-focused.sh`, with a small `OH_BROWSER_WORKERS` and three repeats for the changed spec. Cover desktop and narrow dialog/focus and axe, QR expiry/refresh, stale tab and late callback, empty/revised selection, logout and disconnect. Include focused gateway tests for ownership and no-store behavior.

## Decisions

### 2026-12-10T21:04:05Z · @conductor

Conductor 10.12.2026 (maintainer: keep it simple): logout cancels a pending pairing best-effort (the gateway tells the companion; the companion drops the attempt). No cross-service fencing of native installation: if a link commits in the race window it is still the person's own account and own device, visible in Settings, and they can disconnect it. Amend ADR 0043's wording accordingly.

## Resolution

### 2026-12-10T21:49:11Z · @worker

Fixture-only Settings landed with logout best-effort cancel, revocation on status failure, disabled/operator states, fresh chats, server-relative QR lifetime, Explain cards and ordering coverage; see result.md.

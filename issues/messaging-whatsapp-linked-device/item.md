---
created: 2026-12-10
updated: 2026-12-10
type: feature
status: open
priority: normal
provenance: chat
source_ref: taskfleet:01m9gj3pkdc3bv0y04v4za4ccm/implementation-part:messaging-whatsapp-linked-device
originating_run: 01m9gj3pkdc3bv0y04v4za4ccm
originating_run_kind: spinoff
related: ['@messaging-apps-implementation']
blocked_by: ['@messaging-signal-linked-device']
lane: messaging-apps
lane_seq: 4
---

# Qualify WhatsApp linked-device setup, selected reads and sends end to end

## Description

Provide the second linked-device adapter in ADR 0043. A consumer account is not a Business API integration. Keep disabled by default and do not test against actual accounts until the use is reviewed and authorized.

## Done criteria

- Build a thin stdio Baileys bridge with locked graph and Node, verified runtime artifacts and audited transitive licensing/notices. Persist native state with one writer and do not expose raw sockets or credentials.
- Use the shared Habitat-session-protected Settings flow for QR and verified same-phone number pairing, chat selection and unlink. Bind selection and tool calls to proven canonical peer IDs; fail closed on missing/conflicting aliases and unsupported chats. Drop body history even when native protocol metadata is needed.
- Qualify selected reads, ordinary text sends to selected chats through the recorded person UID, without a gateway permit or confirmation, conflict stop, provider logout and bounded disconnect with phone fallback. Run the transport as a supervised child under the existing companion UID, with private device state held by the companion. Report uncertain sends without replay. Document upgrade/relink and complete applicable terms, privacy and account-risk review before any approved disposable-account smoke.

## Focused checks

Run focused Go companion/gateway/adapter and contract checks plus the named browser spec via `scripts/test-focused.sh`; qualify the pinned payload build. Offline fixtures cover LID/phone aliases, spoofed/missing mapping, duplicate events, failed credential persistence and restart, pairing expiry/rotation, conflict and send timeout with no replay. Verify same-phone pairing and phone-side logout separately only when a live smoke is authorized.

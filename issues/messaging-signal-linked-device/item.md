---
created: 2026-12-10
updated: 2026-12-24
type: feature
status: testing
priority: normal
provenance: chat
source_ref: taskfleet:01m9gj3pkdc3bv0y04v4za4ccm/implementation-part:messaging-signal-linked-device
originating_run: 01m9gj3pkdc3bv0y04v4za4ccm
originating_run_kind: spinoff
related: ['@messaging-apps-implementation']
blocked_by: ['@messaging-settings-link-flow']
lane: messaging-apps
lane_seq: 3
preparation: ready
commits:
- hash: 37c1584a9cfbba47028a54d156e5acaa954ef6ed
  summary: Keep operator-installed Signal out of runtime archive inputs
---

# Qualify Signal linked-device setup, selected reads and sends end to end

## Description

Provide the first device adapter specified by ADR 0043. Start with Signal on the person's own number in the design, not by using personal accounts in development. Keep the provider disabled by default; an unavailable or outdated tool must not break sign-in or Settings.

## Done criteria

- Verify an operator-installed signal-cli pin and prerequisites in `runtime/`; link by QR into private staging, no registration; run one pinned-account manual-receive stdio child with attachment downloads disabled and explicit ACI matching.
- Wire link, disconnect, relink and chat selection to the Signal adapter through the shared Habitat-session-protected Settings flow. Expose bounded reads and single text sends to selected chats as ordinary tools through the recorded person UID, without a gateway permit or confirmation. Run the transport as a supervised child under the existing companion UID, with private device state held by the companion. Show second-screen guidance and phone-side unlink instructions. Distinguish provider acceptance, sure rejection and unknown; never resend.
- Document operator upgrade, expiry/compatibility and license posture. Clear terms/account-risk and privacy gates before any networked smoke with two disposable accounts; record offline vs live qualification without claiming the former proves delivery.

## Focused checks

Run focused Go adapter/companion and gateway tests, contract drift and the named connect/settings browser spec via `scripts/test-focused.sh`. Use offline pinned-protocol fixtures for interleaved JSON-RPC, mismatched ACI, unsupported envelopes, restart, logout, pin drift and uncertain send. Verify provider-specific behavior only on explicitly authorized disposable accounts.

## Comments

### 2026-12-10T22:40:19Z · @conductor

Conductor 11.12.2026: offline adapter landed (run 01m9gyye2hnrfws0yzphp6srz0). Live smoke with two disposable Signal accounts waits for the maintainer's approval and accounts; checklist in result.md. Issue stays open for that.

### 2026-12-24T03:20:31Z · @audit

7f8cd662e, 70c9621ef and 37c1584a9 deliver the Signal adapter, device-state handling and operator pin. Complete the authorised phone trial: link, selected read and send, delivery, restart, uncertain outcome without replay and unlink. Pi registration has its own issue.

## Decisions

### 2026-12-11T05:27:31Z · @jari

(via conductor) Jari 11.12.2026: the live Signal smoke with two disposable accounts may be done.

### 2026-12-11T05:31:38Z · @jari

(via conductor) Jari 11.12.2026: the live smoke links the maintainer's own Signal account (not a disposable one) on the test installation; test messages go to a household member who reports whether they arrived. The maintainer scans the QR himself; the account is unlinked from the phone after the test if he wants.

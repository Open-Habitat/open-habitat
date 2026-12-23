---
created: 2026-12-03
updated: 2026-12-23
type: feature
status: done
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
closed: 2026-12-23
lane_seq: 1
preparation: pending
---

# Prototype: local sign-in for a lone administrator (one-time link + passkey), simulated demo

## Description

## Description

A simulated, clickable demo of signing in to a fresh installation without
GitHub or any outside identity provider, for a lone administrator. Part of
`oidc-sign-in`'s first topic (maintainer 3.12.2026: "sounds good in
principle; make a demo I can walk through").

The flow to simulate:

1. The installation finishes; the terminal (SSH session) prints a one-time
   sign-in link (and how long it is valid).
2. Opening it in a browser: the page explains this sets up the server's
   owner, asks for a Linux account name (prefilled, checked against taken
   names) and creates a passkey (simulated OS passkey dialog: Touch ID,
   phone, Windows Hello).
3. The owner lands in Habitat, signed in.
4. Later sign-in on the same device: one passkey prompt.
5. Adding a second device's passkey from Settings.
6. Lost passkey: over SSH, root runs one command that prints a new one-time
   link; the old passkeys can be revoked.

No passwords. A follow-up demo (after this one is settled) covers growth:
invites, GitHub/OIDC as sign-in sources, linking, the admin passkey as a
fallback.

## Acceptance Criteria

- [ ] A demo round in the usual picker, offered as a Habitat view, that the
      maintainer has walked through and chosen from.

## Decisions

### 2026-12-03T16:27:23Z · @jari

(via conductor) Maintainer 3.12.2026, round 1: direction 1 Linkki. Account name: keep the demo's way (prefill the SSH user, show the collision and its fix). Display name is asked during setup. Command: conductor decided open-habitat host sign-in-link (root's host surface beside apply/check; owner by default, --person <account> later for others). Recovery output names the account it recovers (decided by conductor: root already knows it). Round 2: Linkki only, and riff on adding more devices and keys (phone, another computer, security key, synced passkeys), including whether setup offers a backup device right away.

### 2026-12-03T17:37:09Z · @jari

(via conductor) Maintainer 3.12.2026, round 2: adding a second device needs nothing from Habitat. Synced passkeys (iCloud Keychain, Google Password Manager) appear on the person's other devices, and the browser's own 'use another device' (phone QR) covers the rest. So no add link, no add code, no backup page at setup and no home nudge. Conductor decided the remaining details: Settings › Kirjautuminen keeps the list with rename and revoke (the device in use may be revoked, which signs it out; the last one may not); a one-line note about synced passkeys where the passkey is created; no sync column in the list. Local sign-in for a lone owner is settled as round 1 direction Linkki plus these; next is the growth demo (proto-sign-in-growth).

### 2026-12-03T18:49:56Z · @jari

(via conductor) Maintainer 3.12.2026: show what the re-verification looks like when adding or revoking a passkey more than 10 minutes after the last passkey use (ADR 0041). Round 3, small.

### 2026-12-03T19:39:50Z · @jari

(via conductor) Maintainer 3.12.2026, round 3 (re-verification before adding or revoking a passkey): accepted all five recommendations. (1) Direction 2 Kortissa: the confirmation opens inside the Kirjautuminen card under the row it concerns, not as a Habitat dialog under the browser's passkey dialog. (2) The sentence stands as shown. (3) Revoke asks once, combined with 'Poistetaanko?' (Vahvista ja poista); no separate step. (4) A device-link session keeps add and revoke visible but disabled, with the card's 'Kirjaudu pääsyavaimella' guidance. (5) The 10-minute window stands. Round 3's 'decisions for later review' stand as built. Local sign-in for a lone owner is now fully settled for implementation (local-sign-in).

## Resolution

### 2026-12-03T17:37:09Z · @issuectl

Settled over two rounds (3.12.2026): Linkki; account name as in the demo; display name at setup; open-habitat host sign-in-link; recovery names the account; devices through synced passkeys and the browser's own cross-device sign-in. Implementation waits for the growth demo, since both shape the identity model.

## Reopen Notes — 2026-12-03

_Add rationale for reopening here._

## Comments

### 2026-12-21T20:55:30Z · @prototype-worker

Settled and shipped; recommend closing (the maintainer closes). No new prototype round was drawn: a new demo would re-ask answered questions.

- Rounds `2026-12-03-paikallinen-kirjautuminen-1..3` cover this brief; the decisions of 3.12.2026 above end with "fully settled for implementation".
- The code is on main: one-time link (`internal/cli/host_sign_in_link_linux.go`), setup, sign-in and recovery pages with expired, used, revoked and invalid link messages (`web/src/app/LocalSignIn.tsx`), and passkey settings (`web/src/app/PasskeySettings.tsx`).
- Still open elsewhere: the real-device acceptance in `local-sign-in`.
- Not shipped: recovery for an invited person who loses their last passkey, filed as @local-sign-in-invitee-recovery.

### 2026-12-23T19:14:30Z · @conductor

Closed 23.12.2026: shipped or superseded, see the audit comment above.

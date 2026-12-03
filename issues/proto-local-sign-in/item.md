---
created: 2026-12-03
updated: 2026-12-03
type: feature
status: open
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
lane: local-sign-in-proto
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

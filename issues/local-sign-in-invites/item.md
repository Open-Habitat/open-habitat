---
created: 2026-12-12
updated: 2026-12-12
type: feature
reporter: jari
status: done
priority: normal
related: ['@proto-sign-in-growth', '@local-sign-in']
preparation: ready
provenance: chat
source_ref: chat:2026-12-12/local-invites
lane: unlaned
collision: [internal/broker]
closed: 2026-12-12
---

# Invite people to a local sign-in server: 72-hour link, passkey person

Maintainer 12.12.2026: build invites for local sign-in. On a server with local passkey sign-in only the owner can get in today: `host sign-in-link` creates the first owner and later recovers that owner, and Users & access admits only GitHub users (disabled under local sign-in). Without invites a team or family on a local server, a server in mainland China (where GitHub is unreliable), multiplayer between people on such a server, and lab checks of a new person's onboarding are all impossible.

Design is settled in `proto-sign-in-growth` (rounds `2026-12-03-kirjautumisen-laajeneminen-1..3`, decisions 3.–4.12.2026) and bounded by ADR 0041 (local sign-in, "Growth"): an invite is an administrator-made one-time link valid 72 hours; it always makes a passkey person (one person, one sign-in source); it may make an administrator; the invited person goes through the same landing sequence as the owner setup (account name, display name, passkey).

Scope of this issue (first part): invite link creation, listing and revocation by an administrator in Users & access; redemption creating an ordinary (or administrator) passkey person; the person's removal if not already supported for local people. Company sign-in (OIDC), linking and source switching are later parts of `oidc-sign-in`.

## Acceptance Criteria

- [x] Local administrators can create, list and revoke 72-hour, single-use invitations when the operator opts in.
- [x] A valid invitation creates a new passkey account, optionally with an administrator role. Local invitees are removable without changing the owner’s setup or recovery.
- [x] Focused Go, contract, web and browser checks passed; the independent authorization review and operator instructions are recorded.

## Decisions

### 2026-12-12T20:10:48Z · @conductor

Use the operator-controlled identities.runtime_admission switch to delegate local invite creation and redemption. Invited subjects enter through removable runtime admission; root’s owner-link admission and recovery remain separate. Document the opt-in.

## Resolution

### 2026-12-12T21:03:56Z · @issuectl

Local administrators can issue and revoke passkey invitations, and invited people can join without GitHub. Activation remains an operator opt-in; focused checks and the security review are recorded in result.md.

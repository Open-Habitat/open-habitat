---
created: 2026-12-03
updated: 2026-12-03
type: feature
status: open
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
lane: sign-in
lane_seq: 1
preparation: pending
---

# Local sign-in for a server's owner: one-time link and passkey, no outside provider

## Description

## Description

Sign-in without GitHub or any outside identity provider, for a server's
owner: the settled design of `proto-local-sign-in` (maintainer 3.12.2026).

- At the end of installation, `open-habitat host sign-in-link` (root) prints
  a one-time link (30 min, one use). The same command is the recovery route
  later; its output names the account it recovers.
- Opening the link: the person chooses a Linux account name (prefilled from
  the SSH user, collisions shown and fixed as in the demo), a display name,
  and creates a passkey. They become the owner (administrator).
- Later sign-ins: one passkey prompt. Other devices through synced passkeys
  and the browser's own cross-device sign-in; Habitat makes no add link or
  code.
- Settings › Kirjautuminen: the person's passkeys, rename, revoke (the one in
  use may be revoked, which signs it out; the last one may not).
- No passwords.

Identity: `local:<id>` beside `github:<numeric id>`, leaving room for
`oidc:<hash(issuer, sub)>`. The growth demo (`proto-sign-in-growth`: invites,
GitHub/OIDC as sources, linking, fallback) must not be blocked by choices
made here.

## Next action (maintainer 3.12.2026)

Start now: first a technical design of this stage (ADR, since the gateway
holds sign-in authority), then the implementation.

## Decisions

### 2026-12-03T18:40:50Z · @jari

(via conductor) Maintainer 3.12.2026 on ADR 0041: the go-webauthn dependency is fine; the ADR 0030 exception (root's link holder chooses the new owner account's name, the broker checks it) is natural. The 10-minute recent-passkey window for adding or revoking a passkey: explained, awaiting his answer.

### 2026-12-03T19:39:50Z · @jari

(via conductor) Maintainer 3.12.2026: the 10-minute recent-passkey window in ADR 0041 stands, after seeing it in proto-local-sign-in round 3. Its UI: direction 2 Kortissa (confirmation inside the Kirjautuminen card), revoke confirmation combined with 'Poistetaanko?', device-link sessions get add/revoke disabled with 'Kirjaudu pääsyavaimella' guidance. No open questions remain on ADR 0041; next is rethink-document with the maintainer, then implementation in ADR order.

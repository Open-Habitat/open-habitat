---
created: 2026-12-03
updated: 2026-12-24
type: feature
status: testing
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
lane: sign-in
lane_seq: 1
preparation: ready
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

## Proposed tests per slice

Moved here from ADR 0041, whose implementation order these follow. They are
the design's proposals, not acceptance criteria.

1. **Subject forms.** Table tests of the validator; the existing broker,
   transport, daemon and gateway suites green; `scripts/check-generated.sh`.
2. **First login without a GitHub token.** Transport and daemon unit tests,
   the existing first-login tests, `nativegh` with a non-GitHub subject.
3. **Sign-in source.** Site validation tables (IP-host origin, OAuth
   fields), gateway route tests in both modes.
4. **Broker grants.** Broker unit tests: expiry, single use, replacement, a
   refused redemption keeps the grant, a taken name is never adopted,
   recovery only for a committed admitted binding, the `link` source
   survives host apply. CLI tests of `host sign-in-link` with `--json`.
5. **Gateway passkeys.** A synthetic authenticator in Go (ECDSA keys,
   hand-built authenticator data) driving every route. A rejection table:
   wrong origin, wrong RP ID hash, user verification or presence missing,
   reused or expired challenge, a challenge for another purpose, unknown
   credential, user handle mismatch, counter regression, revoking the last
   passkey, a stale or inherited recent-passkey time. A crash between the
   broker's commit and its reply leaves the owner role pending and the next
   sign-in grants it. A sign-in activates a binding whose socket was
   inactive. The logging-policy test covers the new events.
6. **Browser.** Playwright with Chromium's virtual authenticator: setup,
   sign-in, add after a second browser, rename, revoke the current passkey,
   the last-passkey guard, recovery with removal, expired and used links.
7. **Operator path.** A VM fresh install that ends in a passkey sign-in
   with a virtual authenticator.

## Decisions

### 2026-12-03T18:40:50Z · @jari

(via conductor) Maintainer 3.12.2026 on ADR 0041: the go-webauthn dependency is fine; the ADR 0030 exception (root's link holder chooses the new owner account's name, the broker checks it) is natural. The 10-minute recent-passkey window for adding or revoking a passkey: explained, awaiting his answer.

### 2026-12-03T19:39:50Z · @jari

(via conductor) Maintainer 3.12.2026: the 10-minute recent-passkey window in ADR 0041 stands, after seeing it in proto-local-sign-in round 3. Its UI: direction 2 Kortissa (confirmation inside the Kirjautuminen card), revoke confirmation combined with 'Poistetaanko?', device-link sessions get add/revoke disabled with 'Kirjaudu pääsyavaimella' guidance. No open questions remain on ADR 0041; next is rethink-document with the maintainer, then implementation in ADR order.

### 2026-12-04T07:55:51Z · @jari

(via agent) Maintainer 4.12.2026: ADR 0041 as restated is accepted. Confirmed in the same round: no passkey beside a GitHub sign-in either (one person, one sign-in source applies to GitHub sites too).

### 2026-12-04T17:10:38Z · @maintainer

When root revokes an owner admitted by a setup link, end the owner’s Habitat sessions and remove that admission without deleting the Linux account or its files. The next root-issued setup link can onboard a new owner. This does not change the first-login flow.

## Comments

### 2026-12-04T11:38:22Z · @conductor

Conductor 4.12.2026: slice 4 left root without a way to end the owner's admission (ADR 0041 says root can revoke the owner). Scheduled into slice 7 (operator path) unless slice 5 or 6 needs it earlier.

### 2026-12-04T12:47:48Z · @conductor

Conductor 4.12.2026, for slice 7 (from slice 5): host upgrade's preservation proof must also digest local-identities.json; recovery does not restore the owner's administrator role if administration.json is lost (decide: restore it, or document root's admin role update). Plus owner revoke (noted earlier).

### 2026-12-24T03:20:30Z · @audit

7f04c90d4 implements owner replacement alongside host sign-in-link, gateway passkeys and local-sign-in.spec.ts. On an approved trusted HTTPS route, enrol a physical platform passkey and sign back in after logout. Invited-person recovery is separate.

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
lane_seq: 2
preparation: pending
---

# Prototype: how local sign-in grows to a team and a company (invites, GitHub/OIDC, linking), simulated demo

## Description

## Description

Second demo of `oidc-sign-in`'s first topic (maintainer 3.12.2026: "once the
lone-owner demo is settled, do the same for how it grows"). Starts where
`proto-local-sign-in` ended: a server whose owner signs in with a local
passkey (one-time link from `open-habitat host sign-in-link`). Simulate,
clickably, how it grows to a team and to a company:

- **Invites:** the owner invites a colleague; the colleague gets their own
  Linux account and their own passkey, with no GitHub.
- **Company sign-in source:** the administrator adds GitHub or an OpenID
  Connect provider (Entra ID, Google Workspace, Keycloak) as the
  installation's sign-in source; people sign in with it and are admitted by
  the site's admission list.
- **Linking:** a person who already signs in one way links another, so one
  person never becomes two accounts.
- **Fallback:** the administrators' local passkeys still work when the
  company provider is down or misconfigured.

Identity model to show consistently: `local:<id>`, `github:<numeric id>`,
`oidc:<hash(issuer, sub)>` (the last decided 29.11.2026).

## Acceptance Criteria

- [ ] A demo round, offered as a Habitat view, that the maintainer has
      walked through and chosen from.

## Decisions

### 2026-12-03T18:38:45Z · @jari

(via conductor) Maintainer 3.12.2026, round 1: direction C Jaettu. Invite link 72 h: yes. A first sign-in through the company account goes through the same landing sequence as the invite and owner setup (account name, display name), with linking offered inside it. Whether ordinary people may also sign in with passkeys beside the company sign-in should be configurable by the administrator (round 2 shows it). Administrators are always named separately, never from a provider group (conductor's recommendation, put to the maintainer).

### 2026-12-03T19:07:09Z · @jari

(via conductor) Maintainer 3.12.2026, round 2: (1) A — company people do not sign in with passkeys by default. (2)(3) He wants a model in which these conflicts and corner cases cannot arise at all. Conductor's proposal for round 3: one person, one sign-in source. Each person has exactly one source, set when they are admitted (an invite without a company account gives a passkey person; the company rule gives a company person). Administrators additionally keep their passkeys as the fallback. Linking a company account is an explicit switch of the person's source: their passkeys are removed at that moment, with a clear notice. With this rule no gateway.passkeys setting is needed (q5 moot, q4 moot): company people are out the moment the company closes their account, external invitees keep their passkeys, and nobody is half one and half the other. Next action: round 3 showing this model, then the maintainer's choice.

### 2026-12-04T05:54:27Z · @jari

(via conductor) Maintainer 4.12.2026, round 3: (1) the rule 'one person, one sign-in source' is accepted as shown. (2) Direction B, no exceptions: company-person administrators have no fallback passkey; the owner (passkey person) is the way in during a company outage. (3) Changed from round 1: the same person must be the same account. A company email address identifies the person (same email, same account), because company mailboxes are not forged; the 'Olen uusi täällä' path must not create a second account for an email that already has one. Conductor's implementation condition, in line with his reason: the match uses only the email the configured company provider asserts as verified in the company's own domain, never an address a person typed. (4) Accepted: an open session ends at most 8 h after the company closes the account; removing the person in Settings ends it at once. (5) Too much of a corner case to take a position now; not designed. Sign-in growth is settled for oidc-sign-in.

## Comments

### 2026-12-21T20:55:30Z · @prototype-worker

Settled and shipped; recommend closing (the maintainer closes). No new prototype round was drawn: a new demo would re-ask answered questions.

- Rounds `2026-12-03-kirjautumisen-laajeneminen-1..3` cover this brief; the decisions of 4.12.2026 above end with "settled for oidc-sign-in".
- Invites shipped in `local-sign-in-invites` (done 12.12.2026). Organisation sign-in is on main (`de4eb636e`) and `oidc-sign-in` is in testing, with its live Entra acceptance outstanding.
- Linking has no step of its own to draw: on 17.12.2026 the maintainer decided in `oidc-sign-in` that the first OIDC sign-in opens the existing account with the same verified email, and that the owner's passkey stays as the fallback.
- Not shipped: recovery for an invited person who loses their last passkey, filed as @local-sign-in-invitee-recovery.

### 2026-12-23T19:14:30Z · @conductor

Closed 23.12.2026: shipped or superseded, see the audit comment above.

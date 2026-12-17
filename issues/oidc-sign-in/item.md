---
created: 2026-11-24
updated: 2026-12-17
type: feature
reporter: Jari
status: testing
priority: high
provenance: chat
source_ref: chat:2026-11-24/oidc-sign-in
lane: sign-in
lane_seq: 2
preparation: ready
blocked_by: ['@local-sign-in']
---

# Sign-in with generic OpenID Connect beside GitHub, configured by the administrator

## Description

## What Jari asked (24.11.2026)

Sign-in other than GitHub, so that a team's non-programmers do not need a
GitHub account and so that Open Habitat can be used where GitHub is
unreliable (mainland China).

## Why

- **Who has an account.** People sign in only with GitHub OAuth today. The
  product is for the colleagues who never open a terminal; a bookkeeper or a
  designer has to create a GitHub account just to sign in. Outsiders reading
  the install requirements notice this at once (private launch-readiness
  review, 24.11.2026).
- **China.** GitHub is not formally blocked in mainland China but is
  unreliable (GreatFire tests in August 2026 show github.com/login disrupted),
  and non-programmers there live in WeChat, Feishu, DingTalk and WeCom without
  a proxy. A Hong Kong server does not help: every person's browser still has
  to reach github.com to sign in.
- **Companies.** European companies will ask for Entra ID or Google Workspace;
  a Chinese company deployment for its own CAS or IdP (a LobeChat thread on
  V2EX asks exactly this).

## Direction

Generic OpenID Connect sign-in that the administrator configures in the site
file, beside GitHub, rather than one more named provider. One implementation
covers Keycloak, Entra ID, Google Workspace, Authentik, Casdoor, Authing and
Chinese enterprise IdPs that speak OIDC (Feishu, DingTalk and WeCom directly
or through Casdoor/Authing). Gitee OAuth alone was considered and set aside:
it helps only developers reach a code host, not the non-programmers.

Questions the design has to settle (the gateway holds sign-in authority, so
this is an architecture change and starts from a design note, per
CONTRIBUTING):

- the person's stable identity and its mapping to a Linux user (today
  `github:<numeric id>`), and what happens to an existing person who signs
  in through a second provider;
- how the site file's admission list names OIDC people (subject, email,
  group claim);
- what GitHub sign-in still gives that OIDC does not (repository access and
  the GitHub connection are separate from sign-in and stay available as a
  code-host connection);
- multiplayer and sharing, which today name people by provider subject.

### 2026-11-28 · @jari (via conductor)

Research how this would be implemented and what it means in practice.

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026: identity = hash of (issuer, sub), the standard way: yes. Stage 1: exactly one sign-in source per installation (several later). Session lifetime: whatever does not bother a signed-in person with re-logins. He asked how the 15-20 issues divide and how big the architecture change is; discuss before Stage 0 (ADR).

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026 (2): do not start with an ADR or a formal split into many issues. Stage 1 is done as one issue, step by step: study one topic at a time and decide together how to make it work while keeping it simple; nothing needlessly complex. Prototypes come after the technical principles are settled. Next action: the first topic discussed with Jari (prepare it, do not implement).

## Decisions

### 2026-12-03T14:58:22Z · @jari

(via conductor) Maintainer 3.12.2026: local sign-in for a lone administrator (one-time link printed at install, passkey, SSH recovery, new Linux account with a chosen name) sounds good in principle. First a simulated, clickable demo of that flow (proto-local-sign-in); once it is settled, the same kind of demo for how it grows (invites, GitHub/OIDC as sign-in sources, linking a second method, the admin passkey as a fallback).

### 2026-12-06T15:57:40Z · @jari

(via conductor) If a Habitat account was deliberately set up for a company role address (e.g. `myynti@example.org`), the sales data belongs to that role, not to the employee who first set up the account. The next person the company authorizes to sign in for that same role address should get the existing role account and its data, not a second account or an automatic refusal merely because the person changed. This rejects the blanket refusal for the role-address example in `first-decision-proposal.md`. It does not settle the treatment of personal accounts or how Habitat recognizes an intentional role account and verifies role access. No implementation approval.

### 2026-12-06T16:05:18Z · @jari

(via conductor) One kind of Habitat account. An account such as `myynti@example.org` is an ordinary account: a valid, accepted sign-in to that account opens it. Habitat does not track the people behind it or require a separate delegation or role check. Login methods are not separate Habitat accounts. This supersedes the earlier suggestion to recognize role accounts separately. The binding rule for a new login method and which methods are enabled concurrently are separate design questions; a matching OIDC email claim alone is not a decision to link two credentials.

### 2026-12-06T16:09:17Z · @jari

(via conductor) Prevent duplicate Habitat accounts for the same verified email address within an installation. An email collision on an as-yet-unlinked login must not create another account. The same already-linked company account continues to open the existing Habitat account; there are no special role accounts. How to link a new login to the existing account is still a separate decision; no automatic linking rule or implementation approved here.

### 2026-12-17T12:05:16Z · @jari

(via conductor) Who may sign in with OIDC: anyone inside the configured organisation, without an email admission list. For Entra the token's tenant (tid) must be the configured tenant. Conductor's working assumption, to confirm at implementation review: guest accounts invited into the tenant from elsewhere are not admitted by default. Items 1, 3 and 4 of the 17.12. proposal and the Entra test app are still open.

### 2026-12-17T12:06:38Z · @jari

(via conductor) Moving an existing installation to OIDC: keep it simple. An email address belongs to one person, so on the first OIDC sign-in from the configured organisation, a person whose existing Habitat account has the same email address gets that account; no separate linking step confirmed with a passkey. The local owner (administrator passkey from installation) stays as the fallback: definitely.

### 2026-12-17T12:14:31Z · @jari

(via conductor) Identity is issuer + sub for every provider, Microsoft Entra included; no tid+oid special case. If the Entra sign-in app is ever re-registered and sub values change, the email linking decided earlier reconnects people to their existing accounts on their next sign-in. This supersedes the 17.12. tid+oid proposal.

### 2026-12-17T12:42:58Z · @jari

(via conductor) Implementation approved 17.12.2026, and registering an Entra test sign-in app in the maintainer's own tenant for the live test. local-sign-in's code is on main; its remaining device acceptance does not block OIDC.

### 2026-12-17T12:51:57Z · @conductor

Maintainer 17.12.2026: Store a durable verified email per Habitat account. GitHub sign-in records the verified primary email returned by GitHub at each sign-in; OIDC uses its verified email claim; a local-only owner has none. First OIDC sign-in opens the account with the matching stored verified email. Root’s optional site.json migration map is only a fallback for accounts without one (including local owners and people who have not signed in since the upgrade). Never use a profile email as proof.

### 2026-12-17T13:33:19Z · @conductor

Permanent Habitat removal erases the account and its sign-in links. An organisational identity still eligible at the provider may later sign in to a new empty account. Withdrawal in Habitat immediately blocks the existing account; disable eligibility at the provider to prevent re-entry after permanent removal.

## Comments

### 2026-12-17T11:15:32Z · @conductor

Prioritised by the maintainer (17.12.2026): Microsoft Entra ID through generic OIDC should be usable in a release early enough for a team to try it before a January rollout.

Entra-specific points to settle in the stepwise decisions:
1. Stable identity. Entra's `sub` is pairwise per application: re-registering the sign-in app changes every person's `sub`. The application-independent identifier is `oid` together with `tid`. This bears on the 29.11. decision identity = hash(issuer, sub). Proposal for the maintainer: the identifying claim is chosen by the administrator in the site file, defaulting to `sub`, with an Entra preset of `tid`+`oid`.
2. Admission list stays in OIDC too. Without it every account in the organisation could sign in, guests included. Also check `tid` against the configured tenant so guest accounts from other tenants are refused unless admitted.
3. Scopes. Sign-in needs only `openid` and `profile` (plus `email` if admission is by email). Keep the sign-in app separate from the Microsoft 365 integration app, so IT can consent to sign-in without mail or file permissions. Document this in the Entra setup guide.
4. Moving an installation that already has people (local passkey or GitHub) to OIDC: ADR 0041 says the source cannot change once there are people. A bounded migration (each existing person links their OIDC identity once, confirming with their current method) would let a team start with passkeys and move later.

### 2026-12-17T11:23:07Z · @conductor

Correction (maintainer 17.12.2026): no administrator-selectable identity claim. Proposal for the stepwise decision: identity is issuer + sub, as the standard and the 29.11. decision say; exception: when the issuer is Microsoft Entra (login.microsoftonline.com/<tid>/v2.0) the identity is automatically tid + oid, because Entra's sub is per application while oid survives re-registration of the sign-in app and matches the Microsoft 365 integration.

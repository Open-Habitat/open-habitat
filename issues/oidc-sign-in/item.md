---
created: 2026-11-24
updated: 2026-12-06
type: feature
reporter: Jari
status: open
priority: normal
provenance: chat
source_ref: chat:2026-11-24/oidc-sign-in
lane: sign-in
lane_seq: 2
preparation: pending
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

---
created: 2026-12-31
updated: 2026-12-31
type: task
reporter: jari
status: testing
priority: normal
related: ['@oidc-sign-in', '@m365-tenants-setup-guide-shared-apps']
preparation: ready
lane: unlaned
---

# Study provider-run installations for small organisations

## Description

Some organisations want Open Habitat without running a server or registering applications in their own Entra. A provider then runs one separate installation for each of them. Today every installation needs the same expert work: its own Entra application for sign-in, one for each Microsoft 365 level, a hand-written site file and root commands. For a team of a few people that work can outweigh the benefit.

The comparison people make is with an ordinary web service: the first person signs in with the work account, an administrator approves once, and the application appears in the organisation's Entra by itself. That works because the service has registered one multi-tenant application in its own tenant. This issue studies whether, and how, a provider of separate installations can offer the same, and what else in the product makes small installations expensive to set up and run.

**Next action: research only.** A sourced report with a recommendation and a list of proposed issues. No product change, no real tenant changes and no decision to offer a central service.

## Constraint: self-hosting stays whole

A person who installs their own server must lose nothing. This is a condition of every proposal, not a trade-off:

- An installation works fully with its own applications and keys, without an account with, a call to, or a dependency on any provider or project-run service.
- The provider route is an optional configuration in the open product, not a fork, a closed part or a new default. Any provider can use it.
- The install and setup guides do not become longer or harder for the self-hoster.
- An organisation can move from a provider's application or server to its own without losing accounts, files or conversations.

## Questions

1. **Sign-in.** Can a multi-tenant application owned by the provider serve `gateway.sign_in: oidc` while the issuer stays the customer's own tenant? Check consent and the enterprise application it creates, tenants that block user consent, publisher verification, the `acct` and `verified_primary_email` claims, guests, and refusal of every other tenant. `docs/operations.md` now asks for a single-tenant application.
2. **Whose key is where.** Compare one application for each customer in the provider's tenant, one shared application with a separate credential for each server, and a central sign-in service that no customer server shares a key with. For each: what one compromised server can do to the others, redirect addresses, rotation, and what stops when the provider's application is gone.
3. **Microsoft 365, Google and others.** Which connections can use the provider's applications in the same way, and where do verification, review or the customer's own policy prevent it? Build on `m365-tenants-setup-guide-shared-apps` and the multi-tenant work already done.
4. **First use.** What does the first administrator of a small organisation see, from an invitation to a working conversation? Which steps can wait, and which can be offered right after sign-in, such as connecting Microsoft 365?
5. **Setting up and running many separate installations.** What is missing from the product for a scripted install, unattended upgrades, health reporting, certificates, and tested backup and restore? What can the customer's administrator do without the provider's root access?
6. **Leaving.** Moving to an own application and an own server: what already works (matching by verified email) and what is missing.

One shared server for several customers is outside this issue: the separation studied here is one installation for each organisation.

## Acceptance Criteria

- [x] The report answers each question from the code and current vendor documentation, and marks what was not tested.
- [x] It recommends one sign-in arrangement for small provider-run installations and says when a customer should have its own application instead.
- [x] Every proposal states its effect on self-hosters against the constraint above.
- [x] It names the smallest useful first step and lists the proposed follow-up issues, none of them started.
- [x] It describes the live test that is needed, with synthetic tenants, before anyone relies on the recommendation.

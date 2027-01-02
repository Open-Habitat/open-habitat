---
created: 2027-01-02
updated: 2027-01-02
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@prefer-organisation-email']
lane: unlaned
preparation: ready
---

# The account menu shows another address than the one a person is recognised by

## Description

On a site with `gateway.preferred_email_domains`, a person signed in with GitHub so that Habitat would remember their organisation address (0.8.1). It was stored correctly, but the account menu still showed the private address, and they concluded that it had not worked.

The menu shows the public address of the GitHub profile (`/user`), which GitHub chooses by the person's own profile setting. The stored address comes from `/user/emails`. Nothing tells the person, or an operator who asks them to sign in again, that the two differ.

## Decision

2027-01-02: one address, the one the person is recognised by. When the site prefers domains and an address in one of them was stored at this sign-in, the session's profile shows it. Otherwise the menu is as today: a private primary address is not shown to anyone who chose not to publish it.

## Acceptance Criteria

- [ ] On a site that prefers domains, the account menu and Settings show the preferred address after a GitHub sign-in that stored it.
- [ ] Without the setting, or without a matching address, nothing changes.
- [ ] A Git author address that the person has already chosen is not changed, and the suggestion for a new one is a deliberate choice recorded in the result.

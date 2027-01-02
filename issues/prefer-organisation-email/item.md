---
created: 2027-01-02
updated: 2027-01-02
type: feature
status: in-progress
priority: high
preparation: ready
---

# Recognise people by their organisation's address, not GitHub's primary one

A site can move its sign-in from GitHub to an organisation's identity provider (`oidc-sign-in`). An existing account is then recognised by the verified email address that was stored at an earlier GitHub sign-in. Only the *primary* verified address at GitHub is stored. People often have a private address as the primary one and the organisation's address as another verified one. After the change of sign-in method such a person gets a new, empty account instead of their own, and the operator can't correct it: a `migration_emails` row is ignored once an address has been stored. Asking people to change their primary address at GitHub is not acceptable (maintainer, 2.1.2027).

The maintainer's wish: an address pattern can be configured, which the server prefers.

## Acceptance Criteria

- [ ] The site's configuration can name the organisation's email domains. With GitHub sign-in the server then stores the person's verified address in such a domain, although another is primary. Without the setting, or without such an address, everything stays as it is.
- [ ] Only an address that GitHub reports as verified counts. A domain is compared exactly and case-insensitively: no suffixes, no subdomains.
- [ ] Works while the site still uses GitHub sign-in, so the addresses gather from ordinary sign-ins before the change. One new sign-in corrects an account that already has another address stored.
- [ ] A later sign-in does not bring the primary address back in place of the preferred one. A failed request for the addresses changes nothing and leaves a log line without the addresses.
- [ ] Two accounts can never end up with the same address, and a person with two suitable addresses gets a predictable result.
- [ ] The operator can see, without opening files by hand, which accounts would and would not be recognised after the change, before making it.
- [ ] The operations guide tells how to prepare the change, including that everyone signs in again.

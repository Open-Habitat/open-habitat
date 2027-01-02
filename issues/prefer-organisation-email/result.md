# Organisation email migration

Set `gateway.preferred_email_domains` and apply it while the site still uses GitHub. Everyone must sign in once with GitHub after it is applied. Use `admin access list --json` to check the stored proof (`email_migration`); it shows no addresses. Keep the list when switching to OIDC. GitHub sessions do not survive the switch, so people sign in again via OIDC. The operations guide covers preparation and returning to a predecessor that rejects the new key.

The first choice is an already-stored preferred address that GitHub still verifies, then the verified primary in a listed domain, then the unique address in the earliest matching domain. A tie keeps only a still-verified old address; stale proof is replaced by the selected verified address or cleared. With no preferred match, Habitat uses the verified primary. Failed, malformed or paginated email responses leave the proof alone and log a fixed reason for the account without an address or token. Use Punycode for internationalised domains; no Unicode conversion is performed.

## Remaining operator limit

`migration_emails` still cannot override a private primary address, or a record cleared after the loss of proof. If GitHub cannot supply the intended verified address before the switch, the operator cannot repair that case with a declaration. Reconcile verified addresses at GitHub and sign in again before changing methods. If a previous switch already created an empty OIDC account with the organisation address, that address is owned there and cannot be moved by signing in again with GitHub. Resolve the duplicate through the existing account-removal process only after checking which account has data; do not edit the identity index to force a match. The readiness list cannot show whether a previously recorded address is still verified without another GitHub sign-in; the IdP must also issue the exact same address.

## Release and verification

- Main product `b4329aa2c4e811ac3122c765b69febd2c9f1879d`; main-only test golden `87745aec550fc341faaeec1fccf5c02de2c2c703`.
- Tested local branch `release-proof/prefer-organisation-email-v0.8.1`: clean v0.8.0 product pick `67b4c8f4a3da2569cc2c8c27944e2b50911e2255`, then v0.8.0-only test golden `e62cafb8176ec90c9ddea6d59339aa83bd6f806c`. Do not pick the main-only golden onto the release. Neither golden changes verifier behavior or runtime pins.
- Full gateway and host package tests passed on the tag-based branch. Focused race tests passed for gateway, host and CLI, including 20 runs of concurrent address ownership with jitter. Test-provider migration preserved the existing account, files and administrator role; without preferences it created the expected empty account.
- Focused Chromium GitHub/OIDC specs: 3 passed with 4× CPU slowdown, reply jitter and one worker. Web fast checks (3,302 tests), generated contract and UI reference checks, and contract validation passed. No browser contract or catalog text changed.
- Astra and independent Fable reviewed the final product diff with no actionable findings. Review receipt verified: `2027-01-02-llm-review-prefer-organisation-email`.

## Changelog

Before moving from GitHub to organisational sign-in, hosts can prefer verified addresses in their organisation’s domains and check which accounts have an address ready for migration.

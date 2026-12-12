# Local sign-in invitations

In **Settings › Users and access**, a local administrator can make a 72-hour, one-time link, optionally for another administrator. The link is displayed once. The list shows who made the invitation, when it expires, and whether it is open, used or revoked. Revoking a link does not remove a person who has already joined.

The invitee uses the owner setup page to choose a Linux account name, display name and passkey. The broker never adopts an existing account. Invited people can be withdrawn, restored or removed through Users and access. `host sign-in-link` still sets up or recovers only the owner. No service or socket changed.

The operator sets `identities.runtime_admission` to `true` in `site.json` and runs `host apply` to enable invitations. See `docs/operations.md`.

## Decisions for later review

- **Use removable runtime admission.** The conductor approved using the existing root-controlled switch rather than granting provisioning implicitly when `gateway.sign_in` is `local`. It gates issuing and redeeming invitations; existing members keep their admission when the switch is off. Root's owner link source is untouched.
- **Check the creator's current role.** Keeping the invitation effective after demotion would allow a removed administrator's outstanding link to admit someone else. The gateway checks the role when authorizing finish, and the broker checks admission under its own lock. An already authorized finish can complete. Restoring the creator and the operator switch can make an otherwise live invitation usable again; explicitly revoking it prevents that.
- **Keep the secret out of both the list and the admission ledger.** The broker has a bounded private collection of invitation hashes, separate from root's one-link record so an owner recovery does not replace invitations. It caps unexpired records at 16 and retains the most recent 16 expired records when minting, so recently expired links still get a useful error. The redeemed subject's committed binding spends the link; removing the binding first records that use durably.
- **Keep the optional note private to administrators.** A note can say who should receive the link, but it does not identify or prefill the invitee. The invitee chooses their own display name.
- **Confirm local removal by account name.** GitHub people still confirm by GitHub login. A local person has no GitHub login; the broker checks the exact Linux account name of their binding. The display name is only presentation, never an identity match.

## Verification

- Focused Go checks passed for `internal/provision`, `internal/gateway` and `internal/cli`. They cover invite capacity, expiry, revocation, tampering, concurrent redemption, owner protection, the administrator and CSRF boundary, and lost replies or interrupted use marking through removal.
- Contract validation and generated fingerprints passed. After rebasing onto the source branch, the web checks passed all 2,567 tests; the two focused Chromium specs (`local-sign-in.spec.ts` and `server-access.spec.ts`) passed all 31 cases. The new landing tests exercise an invited administrator on desktop and a regular invited person on a phone viewport with virtual WebAuthn authenticators. No live installation or physical authenticator was used.
- Explain mode blocked minting in the focused check. The desktop Finnish and English cards were visually inspected. The 390 px check asserts the card mapping, text and action guard; the compact captures show the form and focus, not the floating card's visual placement.

## Review

Critical review for authentication, authorization, provisioning and destructive removal. The independent finder and verifier identified and checked four corrections: the staging and list size limits, the broker's owner-removal guard, and the creator's current authority at redemption. All four were applied after assessment; no follow-up issues were filed. The review, assessment and synthetic captures are in `/var/tmp/agent-keep/local-sign-in-invites/`.

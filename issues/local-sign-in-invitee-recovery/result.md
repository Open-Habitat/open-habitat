# Recover an invited person's account

On an installation using local passkeys, root runs `host sign-in-link --person <linux-account>`. Use `--dry-run` first to check the exact account and whether a previous unused link would end. The recipient opens the link in the existing recovery page, creates a passkey, then chooses which old passkeys to remove. A browser administrator can still invite a new person but cannot make a recovery link. Without `--person`, the command still sets up or recovers the owner. It does not create, rename, or modify the recovered Linux account, its home, conversations, connections, or roles.

## Security boundaries

- **Old link.** A link that has been replaced, used, or expired cannot enroll another passkey, even if a browser already began the ceremony. An attacker holding a still-live link can finish first and gain access to the named account only. The broker checks the committed subject and name again when it spends the link. Links do not work while access is suspended or removal is pending, and cannot follow an account name reused after removal. Restoring access can make a still-unused, unexpired link usable again. If it may have leaked while access was suspended, let it expire before restoring access, then mint a new link. A replacement does not undo a recovery that already finished: check the resulting passkeys and remove any that are not trusted.
- **Old session.** Recovery ends sessions tied to passkeys the recipient removes, including sessions handed on by device link. Sessions tied to retained passkeys continue. A stolen cookie tied to a retained key can still act as that person while the session is live. A recently passkey-verified session can also change passkeys under the existing ten-minute rule; a device-link session cannot. Review the passkey list rather than assuming a replacement link or one removed key clears every prior enrollment.
- **Stolen device.** A retained passkey can still sign in from a stolen device if the holder can satisfy its user verification. Removing the passkey rejects it and its sessions, including use of a synced copy of that credential; Habitat does not erase the key from the device or password manager. Neither recovery nor passkey removal revokes independent Linux or third-party access.
- **Audit.** The private root terminal gets the link once. Only its hash is stored in broker state; the secret is not a command argument or journal field. The root command records the mint, and the broker records successful redemption, each naming the recovery account without the credential. The gateway also records passkey enrollment. As for owner links, the command warns if the system journal does not accept its mint record.

## Independent review

GPT-6 Astra reviewed the diff and reported no actionable findings. Its one coverage concern was the new recovery store's behavior with malformed state or an interrupted write. Added broker checks showing that damaged records authorize nothing and do not stop owner recovery or invitations, and that failed staging does not publish a secret or invalidate a prior live link. A retry clears an abandoned staging file and replaces only the intended link. The review call was marked exempt from external corpus publication because this worker is restricted to the product repository and may not push.

## Verification

- Focused Go packages: provision, gateway, and CLI; browser-host fixture tests. Twenty race-detector repeats cover competing redemptions, expiry, replacement, withdrawal/removal and account-name reuse, recovery-store failures, and gateway denial arriving during redemption.
- `scripts/test-web-fast.sh` passed (3,170 tests), including the UI reference and catalog checks. The changed Japanese, Simplified Chinese, and Traditional Chinese messages passed the scoped coverage and staleness checks. Project View validation passed.
- Both focused browser specs (`local-sign-in.spec.ts` and `oidc-sign-in.spec.ts`) passed all 32 cases.
- The desktop and phone Chromium recovery cases passed three repeats each at 4× CPU throttling with 0–250 ms reply jitter (seed `invitee-recovery-20261228`). The cases check the same browser identity on a fresh device, the keep/remove choices, the old session, the unaffected owner session, and refusal to reuse the link. The combined invitation-management and recovery scenario hit Playwright's existing budget under load; splitting the journeys kept the assertions and the timeouts unchanged.
- The browser uses a synthetic broker and WebAuthn authenticators. The Go broker tests exercise the real grant store and use a fake Linux executor. No installation or hardware authenticator was used.

## Changelog

Server operators can give an invited person a one-time link to recover their existing account after losing all their passkeys.

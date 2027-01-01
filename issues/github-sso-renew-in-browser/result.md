# GitHub organisation sign-in: browser repair

## What changed

**Restore GitHub access** opens the organisation's sign-in first. It then uses the site's existing reconnect or, for a confirmed file-backed GitHub CLI sign-in, offers GitHub's device page and a code the person can copy. The same dialog is available in the conversation warning, the exact repository lookup, and Code hosts. It checks the original repository after approval and reports whether access returned. The Finnish title and button are **Palauta pääsy GitHubiin**; **Palaa tänne** remains. The other catalog labels also describe restoring access.

The daemon rechecks the exact refusal before starting GitHub CLI. It prepares the new sign-in privately while Git can keep using the old credential. It replaces only the active `github.com` account's file credential, after matching the account and retaining all its scopes. Other settings, accounts and hosts are kept. A failed, expired, abandoned or interrupted attempt leaves the stored sign-in alone; a detected native change is reported rather than overwritten. Keyring sign-ins, personal tokens and independent helpers are not replaced by this flow. The terminal instruction remains for GitHub CLI sign-ins Habitat cannot renew.

## Proof and limits

- Renewal readback keeps the returned repository and its connection, not a row decorated with an old route or clone state. The web checks and full GitHub connection warning spec passed; this did not use a live GitHub account.
- Focused Go checks passed with the race detector. Synthetic cases exercised the CLI app check, success, a different login or account ID, fewer scopes, expiration, cancellation, a changed file, a busy clone, and keyring-only storage. Restart coverage killed the worker process during device sign-in, checked that the child exited, and verified startup removed the staged credential without touching the old one. The replica `hosts.yml` check compared the complete parsed configuration with only the two active token fields changed.
- Seven Chromium fixtures passed for CLI renewal and site reconnect: a readable repository, a second refusal, expiry, abandonment and a lost attempt after restart, plus the two site-reconnect results. Chromium at 390 CSS px copied the code, opened the device page, and retained the code on return. The Finnish 390 and 900 CSS px captures were inspected and delivered separately. Two existing local GitHub connection/cancellation cases also passed. TypeScript, 283 focused Vitest cases, generated contracts and the generated UI reference passed. Explain card copy and element mapping were checked in source and the catalogs; the cards were not separately captured.
- Astra reviewed credential replacement. Its three findings were fixed and checked locally: use the safe parent-death launcher, do not wait behind a clone while holding a staged credential, and preserve the changed-sign-in reason in the relay reply. The assessment receipt was verified.
- No live GitHub account was used in this slice. Repo readback is not proof of write permission or of a conversation command that selected an independent Git helper or environment token. A native `gh auth` writer does not take Habitat's lock; the accepted window between the final comparison and rename remains.

## Live checks for the conductor

1. With an approved private repository and a file-backed GitHub CLI sign-in that GitHub has refused, press **Restore GitHub access**, complete the organisation sign-in and the device-code approval with the same account, then check the dialog's repository result and `git fetch` in the same conversation.
2. Repeat with a refused site-app credential. It should use the existing reconnect, not show a device code, and return to the same repository with a successful read.

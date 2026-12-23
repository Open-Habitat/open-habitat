# Going back is no failure

`signInDeclined` in `web/src/app/adminConfirmation.ts` recognises the write that a person chose not to confirm. Removing a public address, invitations, site API keys and their limits then report nothing.

## Proof

Tests for a public address and for the site API key form failed first. The browser case for invitations checks that no problem is shown after Back.

## Limits

Other administrator pages still report it as a failed or uncertain change: `declined-sign-in-reported-as-failure`.

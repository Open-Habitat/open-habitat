# GitHub organisation sign-in: site-app repair

## What changed

**Renew GitHub access** is now available in the conversation warning, the exact repository lookup in New Workspace, and Code hosts when the site knows about the refusal. The button opens the repository owner's sign-in in a new tab; after the person returns, it continues with the site's existing GitHub reconnect. The original page and exact lookup are restored. Habitat reads the refused repository again and reports whether it can read it; a connected account alone is not success.

The gateway gives the authenticated daemon the site's public client ID for comparison with the refused read's `X-OAuth-Client-Id`. The daemon only sends the browser the resulting reconnect offer, never the ID or the sign-in URL from the refusal. Before opening the reconnect, the flow rechecks the exact repository and app. Unknown and separately managed connections get guidance, not a reconnect offer. The agent guide links to Code hosts and distinguishes SSH from the browser flow.

## Proof and remaining limit

- Synthetic daemon and gateway tests check the matching and nonmatching app, missing and ambiguous IDs, a private response URL that must not leave the server, and the site ID's provenance. Existing reconnect tests cover a different returned account and keep it from replacing the starting account's native login. Focused Go tests with the race detector, TypeScript, focused Vitest and the contract checks passed. Astra reviewed the site-app slice and reported no findings; the assessment receipt was verified. No live GitHub account was used.
- Two Chromium fixtures passed: the exact lookup returned to its original search with the repository restored, once still refused and once readable. The fixtures also exercised the entry points in a conversation and Code hosts, and checked that Continue was disabled until the organisation page opened. The Finnish dialog captures at 390 and 900 CSS px were inspected and delivered separately. Explain card copy and mapping passed the catalog and generated-reference checks; the cards were not separately captured.
- **GitHub CLI browser renewal is not implemented.** The staged design was approved only if replacement can be conditional on the credential that was refused. The packaged `gh` does not take a shared cross-process lock when it writes `hosts.yml`, so checking and then renaming a staged copy would still be able to overwrite a concurrent native credential change. This slice leaves CLI credentials alone and does not change how an active conversation reads Git credentials. A subsequent decision must settle the native writer boundary before adding browser renewal, its device-code copy, or its expiry and abandonment cases.
- The readback tests repository access using Habitat's own GitHub connection. It is not proof of write permission, nor a check of a conversation command that selected an independent Git helper or environment override.

## Two short live checks for the conductor

1. On a GitHub-sign-in site, use an approved private repository blocked by organisation sign-in. From the warning, press **Renew GitHub access**, sign in to the organisation, then continue. Verify that Habitat returns to the same page, reports a successful read of that repository, and `git fetch` works with the site's credential.
2. With a separately connected GitHub CLI account against the same kind of private repository, confirm the warning does not offer the site's reconnect. Sign in to the organisation, renew via `gh auth refresh --hostname github.com`, then read the same repository. This verifies the remaining fallback, not a browser renewal for GitHub CLI.

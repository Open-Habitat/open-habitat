# GitHub access after moving to OIDC

The browser reuses GitHub CLI's device authorization; there is no second sign-in route, site OAuth app or operator secret. A new OIDC account can connect GitHub under Code hosts. A GitHub-created account still uses its original numeric GitHub ID. On a confirmed repository SSO refusal, Habitat stages the CLI authorization and installs it only after checking that account, the previous scopes and access to the exact repository. A failed or abandoned renewal leaves the existing local credential in place. A lost start reply is read back from the same browser session, not repeated.

## Verification

- Go race checks passed for the gateway, native `gh`, integration relay, and daemon lookup/snapshot paths. These cover cancellation, expiry, an unchanged live credential after refusal, and the session and disconnect gates.
- The 64 focused Chromium cases passed across GitHub sign-in and warnings, local passkeys, OIDC sign-in and OIDC Code hosts. The three final OIDC cases also passed three repeats each at 4× Chromium CPU throttling and up to 250 ms reply jitter, with the original assertion and test deadlines. The first stress run hit repeated page-start costs; the tests now wait for the OIDC callback and separate failed consent from cross-tab recovery without changing product code.
- The fast web check passed (3,331 tests), as did the contracts, catalog, and generated UI reference checks. Astra and then Fable independently checked the final authentication-boundary implementation; no material finding remained after the fixes.

## Before moving a real organization

Use a disposable migration rehearsal and an organization with SAML SSO enforced. The automated provider is a stand-in; it does not prove that the real organization allows the GitHub CLI OAuth app or that GitHub preserves all other grants when the app changes.

1. On the rehearsal site using GitHub sign-in, sign in with a test member who can read a private organization repository. Record the Habitat account, role, one existing workspace, and any GitHub permissions that person actually uses (including workflows and access to other organizations, if applicable). Confirm the original site's OAuth token is working. Do not copy or print either token.
2. Switch the rehearsal site's sign-in to OIDC using the verified-email procedure in `docs/operations.md`. Do not carry over the GitHub OAuth app settings, but do not revoke its current grant: the test needs a working old credential except for the target organization's SSO refusal. Sign in with the member's organizational account and verify the same Habitat account, role and workspace are present.
3. Produce an SSO refusal for that existing authorization (for example, authorize the old app before enabling SSO in the rehearsal organization). Open the exact private repository in Habitat to surface the warning. Open **Restore GitHub access** from **Settings → Code hosts**. Do not assume a generic 403, a blocked OAuth app or a revoked token is an SSO refusal.
4. Open the organization link, establish SSO on GitHub, and select **Continue to GitHub** in Habitat. First approve the device code using a different GitHub account. Verify Habitat explains that it kept the old connection, the target repository is still refused, and previously working GitHub access and the Habitat session are unchanged. Cancel a further attempt after the code appears and repeat the same checks.
5. Establish SSO again on GitHub under the original GitHub account. Enter the new device code and authorize **GitHub CLI**, including the organization's authorization if GitHub offers it. If GitHub asks for the organization's approval, have an owner approve **GitHub CLI** and retry; do not re-enable the old Habitat OAuth callback. Verify Habitat can read the exact private repository, the warning clears, and a private clone and a representative authorized push work. Also verify the other repositories and permissions recorded in step 1 still work. Do not proceed with the migration if GitHub does not grant the required access.
6. In a separate browser session, sign in with an organizational member new to Habitat. Verify Code hosts offers **Connect GitHub**, complete GitHub CLI's device authorization, and verify that the GitHub connection works without changing the new member's Habitat identity or role. If this account needs organization repositories, start an SSO session on GitHub before granting the device authorization and verify that the private repository opens.

Renewal is for an SSO refusal with a readable protected `gh` file credential. It does not replace a locked or unverified keyring credential or guess the old scopes of a token GitHub already rejects for all requests.

## Changelog

On sites using organizational sign-in, connect GitHub in Code hosts or restore access to an SSO-protected repository without leaving your Habitat account.

# Entra acceptance handoff

The synthetic browser completes authorization code sign-in, opens the pre-existing Linux account and administrator role, signs out, and returns to the same account. The Go tests cover Entra-shaped signed tokens, tenant and guest rejection, claim and callback validation, signing-key rotation, verified-email reconciliation, persisted sessions, and broker admission/recheck. Neither reviewer tested a live identity provider.

## Register on the test tenant

- Create a **separate** single-tenant app registration (`AzureADMyOrg`) for Habitat sign-in. Use a confidential **Web** app, not SPA or public client; no implicit grant.
- Register one redirect URI: `<test gateway.origin>/auth/oidc/callback`, with the exact HTTPS hostname and port from `site.json`. Use a DNS origin so the owner passkey can work.
- Add `acct` and `verified_primary_email` to the app's **ID-token** optional claims (`optionalClaims.idToken`). A member must get `acct: 0`; an invited guest must be denied. Use a member for whom the directory emits one authoritative `verified_primary_email`.
- Create a client secret; use its **value**, not the secret ID. Do not copy Graph permissions from the integration registration. Habitat requests only `openid profile email`.

## Configure the test server

Save the secret value in a root-owned `0600` file, for example `/etc/open-habitat/keys/entra-sign-in.secret`. In the root-owned site file, set `gateway.sign_in` to `oidc`, remove the three old `gateway.oauth_` fields, and set:

```json
"oidc": {
  "issuer": "https://login.microsoftonline.com/<Directory (tenant) ID>/v2.0",
  "client_id": "<Application (client) ID>",
  "client_secret_file": "/etc/open-habitat/keys/entra-sign-in.secret"
}
```

Use the tenant GUID, not `common`, `organizations`, the tenant domain, or the integration app's ID. Keep the existing broker admission for accounts being migrated. If the matching existing account has no previously recorded verified email, select its committed subject with `admin access list --json` and add a single `gateway.oidc.migration_emails` entry for that subject and its verified address. Do not list new Entra users there. On a fresh OIDC site, the `identities.admission` array may be empty. Follow `docs/operations.md` for check, plan and approved apply. No new systemd unit or release inventory path is needed. An installation that enables it only needs the OIDC site declaration and the new root-only secret file.

## Acceptance on the live tenant

1. Sign in as an ordinary in-tenant member. Confirm the login opens Habitat, and open a workspace to prove the daemon route works. For a migrated member, check that the Linux account, existing workspaces and roles are unchanged; no second account should exist.
2. In a separate browser session, try an invited guest and an identity outside the tenant. Neither should receive a local session or a new Linux account. Do not capture or share token contents when checking claims.
3. Sign out of Habitat, confirm the Habitat session ended, then sign in again. At the end of the session's administrator recency window (10 minutes), test an administrator change and confirm the provider's account chooser opens and that choosing the same organizational account lets the change finish.
4. Check the owner can still sign in with their existing passkey. Verify a fresh root `host sign-in-link` recovers the owner independently of Entra.

If the live tenant does not emit a verified primary email, resolve that in the test app/tenant before rollout. Do not substitute `preferred_username`, a bare `email` claim, or a token copied from the integration app.

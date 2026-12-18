# Web checks restored

On unchanged `main` (`0a337f127`), `npm run check --prefix web` found two Biome import-order failures and `npm test --prefix web` found 15 failures (2,697 passed). Standalone lint and typecheck were already green.

## Causes

`git log` and the diff point to `de4eb636e` (organizational OpenID Connect sign-in). Running the full Biome check and the four affected Vitest files on that commit reproduced all 17 failures; on its parent `81f088995` and the v0.1.21 candidate `5bcc30a2e`, both checks passed (258/258 targeted Vitest cases). All rows below were introduced by `de4eb636e`.

| Failing check or case | Classification and fix |
| --- | --- |
| Biome: `app/AdminConfirmation.tsx` | Source hygiene: sort the new named import. |
| Biome: `app/OfferOpenPage.tsx` | Source hygiene: sort the new module import. |
| Catalog review: both translation directions and function branches | Product copy: eight US spellings leaked into UK English. Add the regional overrides below; do not change the scanner. |
| Catalog parity: `adminConfirmationText` | Product copy: add the UK override for the organisation sign-in action. |
| Catalog parity: `devicesText` | Product copy: add the UK override for the organisation-account device label. |
| Catalog parity: `explainModeText` | Product copy: add the UK title and lead for the organisation sign-in card (`PK07`). |
| Catalog parity: `localSignInText` | Product copy: add the UK organisation sign-in intro and action. |
| Catalog parity: `serverAccessText` | Product copy: add the UK organisation-account label. |
| Catalog parity: `signInText` | Product copy: add the UK verified-email help. |
| Server access: confirmed restore and row refusal | Stale fixture: select GitHub sign-in for the GitHub user and `/add` response. With no provider flag, restore now takes the non-GitHub `/restore` path instead. |
| Account: removal only for a confirmed connection | Stale fixture: explicitly select GitHub sign-in so the native GitHub card renders. |
| Account: reconnect for expired, missing or working connection | Same stale provider fixture. |
| Account: failed check vs. initial or unspecific read | Same stale provider fixture. |
| Account workflow: off by default, allow via sign-in | Same stale provider fixture. |
| Account workflow: remove scope via sign-in | Same stale provider fixture. |
| Account workflow: remember missing permission and clear it on confirmation | Same stale provider fixture. |
| Account workflow: unread scopes and no row without a working login | Same stale provider fixture. |

No assertions changed and no tests were skipped. Finnish and US English copy are unchanged.

## Gate coverage and verification

- The clean release gate covers all the failing checks: `scripts/ci-local.sh` runs `npm run check`, `npm run typecheck`, then `npm test` for `web`, both now and at `5bcc30a2e`. `biome check` includes lint as well as import ordering. `scripts/prepare-release.sh --gate clean-gate` requires a receipt for the exact release tree. `de4eb636e` is not in the v0.1.21 candidate's ancestry; it was already on the main side when `efd404009` merged the candidate. A green candidate did not establish that the merged tree was green. No gate change needed for check coverage; none made.
- Full Biome check, standalone lint and typecheck passed. Full Vitest: **2,712 passed** in 312 files.
- Host-backed Chromium with two workers, three repeats and focused reply jitter: **75 passed** across `oidc-sign-in`, `sign-in-refusal`, `phone-sign-in`, `admin-confirmation-github`, `admin-confirmation-passkey`, `server-access` and `agent-file-offers`.
- No complete clean release gate or live identity-provider trial run by this worker.

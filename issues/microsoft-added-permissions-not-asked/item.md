---
created: 2027-01-01
updated: 2027-01-01
type: bug
reporter: jari
status: testing
priority: normal
related: ['@microsoft-ask-admin-approval', '@microsoft-card-squeezed']
provenance: agent
source_ref: connections-migration-20270101/microsoft-added-permissions-not-asked
lane: unlaned
preparation: ready
---

# Permissions added to the Microsoft app stay missing after connecting again

## Description

An account was connected when the site's Entra app had mail and calendar permissions only. Files, contacts and Teams were then added to the app, and the person connected the account again. The card went on listing the same permissions as missing and nothing said why. *Grant admin consent* in Entra repaired it in under a minute, without a new sign-in (0.6.0, single-tenant app, level Full, 2027-01-01).

Probable cause, not verified: the sign-in asks for `.default`, which returns the permissions consented to earlier and does not ask for the added ones.

The card's notice says that the organisation has limited Habitat's permissions. Here nobody had limited anything; the app had new permissions that nobody had approved yet. The two need different words and different acts.

## Expected

The card and `integration list` show permissions agents can actually use. The card does not guess whether missing permissions await approval or are blocked. After approval, checking the connection picks up verified new permissions; if access is still missing, signing in again asks for the same level's permissions. Asking an administrator to approve the app is separate (`microsoft-ask-admin-approval`).

## Acceptance Criteria

- [ ] Confirm the refresh and sign-in behaviour with a test tenant whose consent is older than the app's permissions.
- [x] A partial connection says it cannot tell why permissions are unavailable and explains when to check or sign in again.
- [x] With synthetic Entra responses, later consent adds tools, not just rows; when the tool refresh cannot use the new grant, the old tools stay and same-level sign-in can finish the job.

## Comments

### 2027-01-01T15:51:33Z · @conductor

Checked on 0.7.0, 2027-01-01: after the administrator's consent the card and `integration list` report files and contacts as working with full access, but the connection keeps the scopes stored at sign-in, which lack files, sites and contacts. The files area then offers 4 tools instead of its full set, without the new upload tool, and the agent's guide has no part about files. So the card says more than an agent can do. The last criterion is therefore not met by consent alone; until it is, the card should ask for connecting again.

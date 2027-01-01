---
created: 2027-01-01
updated: 2027-01-01
type: bug
reporter: jari
status: open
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

Where it can be told, the card says that the app has new permissions waiting for approval and gives the link that approves them, or the message for one's own administrator (`microsoft-ask-admin-approval`). Connecting again asks for the added permissions when the person may approve them.

## Acceptance Criteria

- [ ] The cause is confirmed with an account whose consent is older than the app's permissions.
- [ ] The card distinguishes a permission that waits for approval from one that the organisation withholds, or says honestly that it cannot tell, and names the next act.
- [ ] After approval the card shows the new services without connecting again.

## Comments

### 2027-01-01T15:51:33Z · @conductor

Checked on 0.7.0, 2027-01-01: after the administrator's consent the card and `integration list` report files and contacts as working with full access, but the connection keeps the scopes stored at sign-in, which lack files, sites and contacts. The files area then offers 4 tools instead of its full set, without the new upload tool, and the agent's guide has no part about files. So the card says more than an agent can do. The last criterion is therefore not met by consent alone; until it is, the card should ask for connecting again.

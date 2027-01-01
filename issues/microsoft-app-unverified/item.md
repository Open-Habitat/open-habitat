---
created: 2027-01-01
updated: 2027-01-01
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@small-hosted-installations', '@microsoft-ask-admin-approval']
provenance: agent
source_ref: connections-migration-20270101/microsoft-app-unverified
lane: unlaned
preparation: ready
---

# Microsoft's approval page calls Habitat's app unverified

## Description

Microsoft's approval page shows Habitat's app as *unverified*. For an organisation's administrator who has never heard of Habitat this is the first impression, and some organisations refuse unverified apps altogether. Seen in an organisation's approval on 1.1.2027.

### To find out

- What publisher verification requires today (partner account, verified domain, cost, who the publisher is) and what changes on the approval page.
- Whether it can help an installation that registers its own app, or only an app shared by several installations (`small-hosted-installations`, where the owner of the shared apps is still undecided).
- What the setup guide should tell the administrator meanwhile.

## Acceptance Criteria

- [x] The requirements and a recommendation are written down with their sources.
- [x] The setup guide says that the mark appears, why, and how to check that the app is the right one.

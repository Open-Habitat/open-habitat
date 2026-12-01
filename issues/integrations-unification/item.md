---
created: 2026-12-01
updated: 2026-12-01
type: task
reporter: jari
status: open
priority: normal
provenance: conductor
provenance_detail: Jari 1.12.2026, conductor conversation
lane: unlaned
preparation: pending
---

# Unify the API integrations into one standard way

## Problem

Open Habitat has many similar API integrations (Microsoft, Google, Atlassian
and Trello, Dropbox, DAV calendars/contacts, Apple, Gitea/GitLab code hosts,
IMAP/SMTP mail, IPRally in progress, Airtable designed), each built a little
differently: connect flows, credential storage and refresh, how the agent
reaches it (MCP areas, CLIs, synced files), guarded calls, Settings cards,
status and expiry, agent skill texts. Jari (1.12.2026): unify them, so there
is a standard way to build an integration; prototype what needs
prototyping; then build new ones (Airtable first) within it.

## Next

1. Decide the nine questions at the end of [design.md](design.md); 1, 2, 4
   and 5 shape the contract and card work, 8 is an authority change shared
   with `iprally-integration`.
2. Prototype the five surfaces in design.md section 3 (unified card,
   connect and change-access dialog, expired and renew states, the list,
   disconnect).
3. Migrate in the order of design.md section 4; steps 2 and 3 can start
   beside the prototype once IPRally has landed. Airtable's read level is
   step 8. What was decided by judgement is in [result.md](result.md).

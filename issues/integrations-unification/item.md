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

1. Study and design: inventory and a unified model (this issue's design.md).
2. Prototype the unified Settings › Integrations surfaces.
3. Migrate step by step; Airtable built on the result.

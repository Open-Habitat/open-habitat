---
created: 2026-12-01
updated: 2026-12-01
type: feature
reporter: jari
status: open
priority: normal
provenance: conductor
provenance_detail: Jari's request in the conductor conversation 1.12.2026
lane: unlaned
---

# Airtable integration

## Problem

People need their agent to work with Airtable bases (read and update
records, look up tables and fields), like the existing integrations
(Microsoft, Google, Atlassian, Dropbox, DAV). Jari 1.12.2026: needed; design
it first, then prototype whatever interface it needs.

## Next

1. Design: how a person connects Airtable (OAuth vs personal access token,
   scopes, which bases), how the agent reaches it (MCP server or CLI, the
   integration area pattern, what is guarded and asks first: deletes, bulk
   updates, schema changes), where credentials live, rate limits, and
   multi-person installations.
2. Prototype the Settings › Integrations surface and any consent screens.

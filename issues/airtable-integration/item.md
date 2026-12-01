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
preparation: pending
---

# Airtable integration

## Problem

People need their agent to work with Airtable bases (read and update
records, look up tables and fields), like the existing integrations
(Microsoft, Google, Atlassian, Dropbox, DAV). Jari 1.12.2026: needed; design
it first, then prototype whatever interface it needs.

## Next

1. Review the recommendations in [design.md](design.md), especially the official
   MCP transport, OAuth/DCR and asking before every write. These are proposals,
   not authorization to implement a new transport.
2. Choose the directions of prototype round 1 (`2026-12-01-airtable-1`): the
   card's requested-versus-granted display and the multi-record question.
   Round summary and questions are under "Kierros 1" in
   [result.md](result.md).
3. Qualify native OAuth/transport reuse and guarded worker refusal before
   product implementation. Design-only evidence is in [result.md](result.md).

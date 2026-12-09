---
created: 2026-12-09
updated: 2026-12-09
type: improvement
reporter: conductor
status: open
priority: normal
provenance: maintainer
source_ref: research:snappy-actions-research/unit-a
lane: unlaned
---

# Archive waits for a full worker read before the row leaves; time and shorten the helper preflight

## Description

Unit A of issues/snappy-actions-research/research.md. The archive confirmation awaits GET /api/v1/agents/<id>/spinoffs (native session observations + Taskfleet version/list/show) before the row can leave. Instrument each phase, then narrow the read to the facts the confirmation decision needs, keeping identical decisions for empty, live, retained, partial, off-scope and known-wake cases. Quick test: in the table of research.md.

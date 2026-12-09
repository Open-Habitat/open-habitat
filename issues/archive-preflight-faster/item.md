---
created: 2026-12-09
updated: 2026-12-10
type: improvement
reporter: conductor
status: done
priority: normal
provenance: maintainer
source_ref: research:snappy-actions-research/unit-a
lane: unlaned
closed: 2026-12-10
---

# Archive waits for a full worker read before the row leaves; time and shorten the helper preflight

## Description

Unit A of issues/snappy-actions-research/research.md. The archive confirmation awaits GET /api/v1/agents/<id>/spinoffs (native session observations + Taskfleet version/list/show) before the row can leave. Instrument each phase, then narrow the read to the facts the confirmation decision needs, keeping identical decisions for empty, live, retained, partial, off-scope and known-wake cases. Quick test: in the table of research.md.

## Acceptance Criteria

- [x] Record cold and warm preflight phases under both browser settings.
- [x] Shorten completed-run reads without changing the confirmation rules or HTTP shape.
- [x] Pass the named archive browser specs, focused daemon checks and contract validation.

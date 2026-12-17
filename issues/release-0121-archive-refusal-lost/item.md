---
created: 2026-12-17
updated: 2026-12-17
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Repeatable Chromium release gate observation
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/archive-refusal-lost
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
---

# Archive refusal can disappear after leaving for the workspace

## Description

Two AMD64 clean gates for the same product tree failed `web/tests/archive-uncertain-refusal.spec.ts:15`, “archive refusal shows in the workspace it left for and stays there.” The browser navigated to the workspace after pressing Archive but never displayed `archive-error` within 15 seconds (line 62). The scenario stubs a refusal and purposely holds rendering open under CPU throttling. If this path is reachable outside the harness, a person could leave their conversation thinking it was archived even though the archive was refused.

Find whether the expected notice was lost, arrived too late, or the synthetic route sent a different result. Preserve the refusal, persistence, and workspace-local assertions. Do not waive this result without a concrete test-only cause.

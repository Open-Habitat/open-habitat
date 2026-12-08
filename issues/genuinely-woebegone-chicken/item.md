---
created: 2026-12-08
updated: 2026-12-08
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01m9bfxvsfgwp18sd9ptfdcbjs/model-picker-six-routes
originating_run: 01m9bfxvsfgwp18sd9ptfdcbjs
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-08
---

# Model picker browser test still expects five connection routes

## Description

The existing nothing-connected case in web/tests/model-picker-one-list.spec.ts fails on main: the test expects five routes, while the picker returns six (OpenAI Codex, Claude bridge, OpenAI, Anthropic, DeepSeek and Google). Reproduced with scripts/test-focused.sh --area browser --spec model-picker-one-list.spec.ts --tag "nothing connected". This makes the spec fail even when the picker is functioning; update the assertion to cover the intended actionable routes rather than the stale count.

## Resolution

### 2026-12-08T19:20:04Z · @issuectl

Six routes is correct product behaviour (Google API-key route added). The spec now asserts the connect routes by identity and order. Spec ran green three times.

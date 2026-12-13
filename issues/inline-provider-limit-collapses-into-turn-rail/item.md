---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: fixed
priority: high
provenance: chat
source_ref: taskfleet:01m9qgczgcv5brhd4w3055mftq/reported-bug:inline-provider-limit-collapses-into-turn-rail
originating_run: 01m9qgczgcv5brhd4w3055mftq
originating_run_kind: spinoff
closed: 2026-12-13
---

# Inline usage-limit warning collapses into the turn rail

## Description

After a provider usage-limit failure, the inline warning below the failed reply can collapse to a narrow amber strip. The title wraps one letter at a time even though the reply above it has normal width. The warning should align with the reply, remain readable and wrap without overflowing at desktop and phone widths, both when the turn ends and after reloading the conversation.

## Acceptance Criteria

- [x] A failed-turn usage-limit warning aligns with the reply, stays readable and does not overflow at desktop and phone widths, before and after reload.

## Resolution

### 2026-12-13T10:59:43Z · @issuectl

Turn notices now explicitly occupy the reply column instead of being auto-placed in the 18 px rail track. In the synthetic host-backed Chromium conversation, the regression measured a 26 px warning before the fix, alongside 706 px and 266 px failed replies at 1440 px and 320 px viewports. Both viewports now pass the alignment, wrapping and overflow checks after the failed turn and after reload, and the composer remains usable. The live thinking-limit and approaching-limit scenarios also pass.

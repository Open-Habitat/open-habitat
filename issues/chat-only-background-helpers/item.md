---
created: 2026-12-13
updated: 2026-12-13
type: feature
reporter: conductor
status: open
priority: normal
provenance: other
provenance_detail: interactive-only-model-routes implementation part
source_ref: issue:interactive-only-model-routes/part-c
lane: chat-only-limits
lane_seq: 2
preparation: ready
---

# Chat-only models: background helpers skip chat-only routes

## Description

Part (c) of `interactive-only-model-routes` (ADR 0046 "Titles, recaps and icons"): the shared background selector checks the conversation route before ranking candidates; on refusal it skips the helper and records why instead of searching other accounts; an independently chosen eligible recap model still works; automatic choices without a conversation consider only eligible candidates.

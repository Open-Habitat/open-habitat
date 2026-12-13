---
created: 2026-12-13
updated: 2026-12-13
type: feature
reporter: conductor
status: done
priority: normal
provenance: other
provenance_detail: interactive-only-model-routes implementation part
source_ref: issue:interactive-only-model-routes/part-c
lane: chat-only-limits
lane_seq: 2
preparation: ready
closed: 2026-12-13
---

# Chat-only models: background helpers skip chat-only routes

## Description

Part (c) of `interactive-only-model-routes` (ADR 0046 "Titles, recaps and icons"): the shared background selector checks the conversation route before ranking candidates; on refusal it skips the helper and records why instead of searching other accounts; an independently chosen eligible recap model still works; automatic choices without a conversation consider only eligible candidates.

## Acceptance Criteria

- [x] Skip title and recap generation on a chat-only conversation route without charging another account. Keep an independently selected eligible recap model usable.
- [x] Restrict icon selection to eligible routes and leave the existing icon unchanged when none is available.
- [x] Record the Go, contract and browser checks and independent billing review in [result.md](result.md).

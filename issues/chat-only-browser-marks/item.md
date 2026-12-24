---
created: 2026-12-13
updated: 2026-12-24
type: feature
reporter: conductor
status: in-progress
priority: normal
provenance: other
provenance_detail: interactive-only-model-routes implementation part
source_ref: issue:interactive-only-model-routes/part-d
lane: chat-only-limits
lane_seq: 3
preparation: ready
---

# Chat-only models: Settings, picker and the refusal line in the conversation

## Description

Part (d) of `interactive-only-model-routes`: Settings' Seuraukset (round 1), the model picker's chat-only mark and wording (round 1), Habitat's line with eligible-model replies for worker and helper refusals (round 3, Viestissä), the blocked-round mark for a helper, and the agent's guidance on how to word a refusal (ADR 0046 "One refusal").

## Comments

### 2026-12-24T03:20:30Z · @audit

70b06e98e and bd6d87c91 ship the preview and badges; 695e4fb43 supplies structured refusal history in spinoffs.ts. Render one refusal in the owning conversation with eligible one-round replies, mark blocked helpers and teach the agent not to duplicate it or silently change billing routes.

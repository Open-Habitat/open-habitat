---
created: 2026-12-22
updated: 2026-12-25
type: bug
status: testing
priority: normal
provenance: ai-review
source_ref: taskfleet:01maekykggjw1vfxt3enxrcjd0/review-finding:sha1:f304b2830c732f7b2190dfb960c8d2eb410d21cb
review_source: ai-review
originating_run: 01maekykggjw1vfxt3enxrcjd0
originating_run_kind: spinoff
labels:
- ai-review-model:claude-fable-5-2
- ai-review-model:gpt-6-astra
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_confidence: high on code path; medium on frequency
review_severity: medium
review_target: Jatkumo continuation diff against feceb1073
lane: conversation-owns-what-runs
lane_seq: 41
preparation: ready
---

# A late Pi opening can leave the Jatkumo source and workers behind

## Description

Pi can save a Jatkumo opening only when it persists the first assistant message. When that takes over 45 seconds, Habitat stops watching for the native opening even if the successor is still working. A later saved opening does not move the workers or retire the source. The successor can be visibly working while the source still appears in the person's queue.

The existing Chromium case `confirmation timeout and later manual archive settle the successor` in `web/tests/conversation-handoff.spec.ts` reproduces the retained source: hold the synthetic Pi opening until the handoff reports `source_kept`, then release it. The opening appears, but the test must archive the source manually. In `finishHandoff`, the same deadline ends the only ownership transfer attempt, so no workers can move on that late proof either.

Handle a late native opening while the same successor attempt is still current, or give the person a clear recovery path. Preserve the native-proof fence, never replay the opening prompt, and leave the source available if a new turn, live work, or an unanswered question makes automatic retirement unsafe.

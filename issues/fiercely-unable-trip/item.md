---
created: 2026-12-09
updated: 2026-12-09
type: bug
status: fixed
priority: normal
provenance: ai-review
source_ref: taskfleet:01m9cg9ahqv659bdayxxq5m74y/review-finding:sha1:6b40ec5d9cef1e7691adcef9fd71c4814e8aa0ff
review_source: ai-review
originating_run: 01m9cg9ahqv659bdayxxq5m74y
originating_run_kind: spinoff
labels:
- ai-review-model:claude-fable-5-2
- ai-review-model:gpt-6-astra
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_confidence: high
review_severity: medium
review_target: discarded-failed-run fix diff
lane: unlaned
preparation: ready
closed: 2026-12-09
---

# Discarded unmerged workers can stay actionable after a partial refresh

## Description

## Problem

A cancelled or completed-but-unmerged worker can still show an attention dot and Handle after its retained branch and worktree are removed. A stale button can send the parent a request to recover work that no longer exists.

## Reproduction

Open the Workers panel while an ended, unmerged worker still has work. Remove its branch and worktree with Taskfleet. Keep the panel open and have the next inventory read be partial, for example because Taskfleet reports an unrelated transcript-discovery warning. The daemon excludes the worker after observing no retained work, but the client keeps its previously actionable row because it cannot distinguish verified removal from an incomplete read.

The daemon should tell the client what it positively observed as gone, while still keeping rows omitted by a truly incomplete read. Cover the transition with a partial-response regression test. Failed rows are handled separately by the discarded-failed-run fix.

## Acceptance Criteria

- [x] A partial refresh clears Handle and attention for a verified discard, without removing other workers merely omitted by that refresh.
- [x] Daemon and browser regression coverage verifies the transition.

## Resolution

### 2026-12-09T21:58:19Z · @issuectl

The Workers panel retires a verified discard on partial inventories without dropping unobserved rows. Focused daemon, contract, web and repeated browser checks passed.

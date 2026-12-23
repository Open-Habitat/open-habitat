---
created: 2026-12-09
updated: 2026-12-23
type: bug
status: testing
priority: normal
provenance: ai-review
source_ref: taskfleet:01m9e96xrwrbc64c7qvvsh90m2/review-finding:sha1:ae80a67dcf4d827a41a59bc735f4f25d48f458d6
review_source: ai-review
originating_run: 01m9e96xrwrbc64c7qvvsh90m2
originating_run_kind: spinoff
labels:
- ai-review-model:claude-fable-5-2
- ai-review-model:gpt-6-astra
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_confidence: high
review_severity: medium
review_target: ef2611156 (discarded unmerged worker partial-refresh fix)
lane: spinoff-pill
preparation: ready
---

# Merged and cleaned-up workers can stay actionable after a partial refresh

## Description

## Problem

A worker that merged successfully and cleaned up its branch and worktree can still show the old attention mark and Handle action in an open Workers panel. Handle can send a redundant request about work that has already landed.

## Reproduction

Start with an ended, unmerged worker whose retained branch is visible and actionable. Keep the parent conversation open, merge the worker successfully, and let its branch and checkout be cleaned up. Make the next Taskfleet inventory partial (for example, an unrelated transcript-discovery warning), while the selected worker's `run show` reports `landed: true` and no retained work.

`internal/daemon/spinoffs_linux.go` omits this landed row when it has no retained work. `web/src/app/SpinoffConversation.tsx` keeps rows omitted by a partial inventory, so the browser still uses the old unmerged, preserved row to decide whether to offer Handle. A subsequent complete read clears it. The discard fix only identifies completed or cancelled *unlanded* runs as removed.

Return positive removal evidence for a landed, cleaned-up run as well, without removing merged runs that still need cleanup or rows that were not observed. Cover the partial refresh from a retained unmerged row to landed-and-cleaned.

## Decisions

### 2026-12-12T09:12:01Z · @jari

(via conductor) 12.12.2026 triage: accepted: small fix.

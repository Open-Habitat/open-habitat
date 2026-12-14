---
created: 2026-12-12
updated: 2026-12-14
type: bug
status: fixed
priority: normal
provenance: ai-review
source_ref: taskfleet:01m9p1vf9jvw1x7nqdkbyaprrz/review-finding:sha1:3b25102496c3404ed29892eedf0bd014f49e3df6
review_source: ai-review
originating_run: 01m9p1vf9jvw1x7nqdkbyaprrz
originating_run_kind: spinoff
labels:
- ai-review-model:claude-fable-5-2
- ai-review-model:gpt-6-astra
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_confidence: medium
review_severity: medium
review_target: 8b0cb054c..99b09cb8c
lane: provider-recovery
preparation: ready
closed: 2026-12-14
commits:
- hash: 2db326d84
  summary: clear quota notices on proven provider retry outcomes
---

# A recovered provider attempt leaves a permanent quota notice

## Description

## Description

A retryable provider throttle (such as an Anthropic API-key HTTP 429) can leave a permanent usage-limit notice on the turn even when Pi retries automatically and answers. The notice can then make a successful turn look blocked. If the retry budget is exhausted, more than one attempt can leave a notice.

## Evidence

Pi retains the failed assistant entry in raw history and appends a native `context_edit` to omit it from the model context before retrying. Habitat classifies every such failed entry in `internal/daemon/history_blocks_linux.go` and `savedTimeline` in `web/src/app/HistoryView.tsx` renders its `provider_limit`. A synthetic Vitest render of a user entry, a quota-bearing errored assistant entry, a `context_edit`, and a successful assistant entry produced two assistant rows and one persistent quota notice.

## Expected

A successful automatic retry should not leave a warning that suggests the person must wait. Keep a single visible notice for a terminal limit and preserve the native attempt history. Match Pi's recovery evidence rather than treating any later assistant message as the retry; a later independent native turn need not start with a user message, and the original attempt and recovery can enter the client through different history windows or the journal.

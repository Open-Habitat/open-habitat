---
created: 2026-12-28
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: ai-review
source_ref: taskfleet:01maxj3d6vzg0pcvyb9x3cxfj8/review-finding:stop-returned-delivered-answer-question-closed
review_source: ai-review
originating_run: 01maxj3d6vzg0pcvyb9x3cxfj8
originating_run_kind: spinoff
labels:
- ai-review-model:gpt-6.2-sol
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_confidence: high
review_severity: medium
review_target: 08f9ef6ae..38546607d
lane: unlaned
preparation: ready
---

# Stop returns a delivered answer whose question stays closed

## Description

## Problem

Queue an answer to a recorded open question. After Pi records the quoted user message but before it produces output, press Stop. Stop can return that answer to the field, quoted to the question, but native history has already closed that question. The panel and Your turn are correctly absent according to the host. Resending from the returned quote may proceed as a reply to the transcript entry, but the person cannot reopen the question and choose a different answer from its page.

This predates the browser optimism change. `TestReturnedAnswerKeepsItsQuestion` in `internal/daemon/unsent_linux_test.go` covers the after-delivery return; `scanBranchStream` in `internal/daemon/process_interrupted_linux.go` and `openOwnerQuestions` in `internal/daemon/process-extension.mjs` each close a question on the native quoted user message.

## Decision

If a no-output abort should return the decision to the person, derive that from the existing native branch in both projections: a quoted answer followed by an abort before the model produces output leaves its question open. This also reopens a direct answer on the same kind of abort, even without a returned field copy. The narrower alternative is to record the exact delivered queued answer that Stop returned, and reopen only for that explicit record. That needs a native write and correlation at the clear/abort boundary. Either way, keep the native reply in the transcript and avoid a browser-side record of whether the question is open.

---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: untriaged
priority: normal
provenance: ai-review
source_ref: taskfleet:01m9ptgzpbn227xnrpkzc899pb/review-finding:since-away-frozen-row-keys
review_source: ai-review
originating_run: 01m9ptgzpbn227xnrpkzc899pb
originating_run_kind: spinoff
labels:
- ai-review-model:gpt-6-astra
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_severity: P2
review_target: web/src/app/useNewSinceAway.ts
---

# Loading older history can strand the unread divider and jump

## Description

The return divider can disappear, leaving its unread jump without a target,
after loading older history. A tool result initially renders on its own if the
newest history page omits its call. If that result heads the unread batch,
loading the page containing the call moves the result into the assistant turn.
The batch still refers to the former standalone result row, so the separator and
jump cannot find it and seeing the replacement turn does not clear the old mark.

Source-confirmed scenario, not yet replayed in a browser: save a checkpoint after
an assistant entry with multiple calls and before two of its tool results.
Reopen with the checkpoint and results in the newest page but the calls in the
older page. The divider starts at the first orphan result. Load the older page:
the turn now owns both results, but the batch still targets the first orphan.

Expected: after paging, keep the divider and jump reachable and acknowledge the
unread batch item when the turn that now contains it has been seen. The batch
need not absorb new live arrivals.

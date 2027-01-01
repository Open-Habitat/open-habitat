---
created: 2026-12-28
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: ai-review
source_ref: taskfleet:01max25gd4x9a1ht23mj9erv1x/review-finding:returned-draft-two-tabs-send
review_source: ai-review
originating_run: 01max25gd4x9a1ht23mj9erv1x
originating_run_kind: spinoff
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_target: 9aa47b24e^..d6d671ab8
lane: unlaned
preparation: ready
---

# Two tabs can send the same returned first-message draft

## Description

Two tabs viewing the same new-conversation field can both show the same returned first message. This can happen when a person checks a failed creation, then opens the draft in another tab to continue. If Send is pressed in both tabs before either sees the other's update, both tabs can open a conversation and submit the same words.

Each press creates fresh conversation and message IDs. The new attempt is written under its own lock; the shared returned record is only retired afterward (`rememberPendingCreation` in `web/src/app/firstMessages.ts`). That per-attempt lock does not decide which tab may send the returned draft. The daemon correctly treats the two fresh IDs as different messages.

Make a Send from a shared returned draft claim its source before creating a new attempt. Preserve the words if the winner cannot save the new attempt; the losing tab must not send a second copy.

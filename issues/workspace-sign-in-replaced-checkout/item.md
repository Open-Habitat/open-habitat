---
created: 2026-12-29
updated: 2026-12-29
type: bug
status: untriaged
priority: normal
labels:
- ai-review
- ai-review-model:claude-fable-5-2
provenance: ai-review
source_ref: taskfleet:01mb0fchbr1kngvse88hf6en1t/review-finding:F6-subscription-checkout-replaced
originating_run: 01mb0fchbr1kngvse88hf6en1t
originating_run_kind: spinoff
review_source: ai-review
review_target: ee84205e2
review_severity: medium
review_confidence: high
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
---

# Workspace sign-in cannot be confirmed after a checkout is replaced

## Description

Assign a sign-in to a Git workspace, remove the workspace and clone it again with the same name. The new checkout has a different identity. Reloading Settings and choosing a sign-in still returns `subscription_checkout_changed`: the assignment writer refuses the mismatch, and Settings has no way to confirm a replacement. A checkout moved to a new name can similarly remain reserved against the old assignment. Ordinary Git initialization within the same directory is a different case and retains the choice.

Keep blocking launches on the unverified checkout. Offer an explicit confirmation of the newly verified checkout, after affected work stops, and invalidate old continuation and transfer rights. Do not have a new checkout silently inherit or fall back from the old sign-in.

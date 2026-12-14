---
created: 2026-12-14
updated: 2026-12-14
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: taskfleet:01m9temcadkm2ned70q95wf3tj/draft-model-choice
originating_run: 01m9temcadkm2ned70q95wf3tj
originating_run_kind: spinoff
closed: 2026-12-14
---

# Keep the chosen model with the unsent conversation

Start a conversation, select a different model and thinking level before typing, visit another conversation, and return. The picker falls back to the default and the first send may use the wrong model. Keep the explicit selection with that unsent draft, not with the workspace default or other conversations.

## Acceptance Criteria

- [x] Returning to an empty draft restores its model, provider, and thinking, and the first request carries that choice.
- [x] Other drafts and identities do not inherit the choice; account defaults and native history still own established settings.

## Resolution

### 2026-12-14T14:32:05Z · @issuectl

The two host-backed regressions now verify the restored picker and the model fields on the first send or worktree creation request. See result.md for checks and the unchanged-bundle comparison.

---
created: 2026-12-29
updated: 2026-12-29
type: bug
reporter: jari
status: in-progress
priority: normal
provenance: maintainer
source_ref: taskfleet:01mb06k58ty1h87xrqwn70a3bm/task:open-questions-panel-state
originating_run: 01mb06k58ty1h87xrqwn70a3bm
originating_run_kind: spinoff
---

# Open questions panel forgets its inner state when the conversation changes

## Description

# Open questions panel forgets its inner state when the conversation changes

## Description

The maintainer reported on 29.12.2026 that the inner state of the open questions side panel does not survive changing the chat.

`web/src/app/BrowserConversation.tsx` keeps the unsent answer and clarification texts in one `questionDrafts` slot tagged with `questionDraftScope` (identity and conversation). The first edit in another conversation replaces that slot, so the first conversation's drafts are gone, and a remount loses them at once. The chosen question page is separate state in the same component or in `OpenQuestionsList`, which is keyed by the same scope, so the panel comes back at its list instead of the page. Losing half-written text is the serious half.

Expected:
- Leaving a conversation and coming back, in either direction and through any route (rail, search, back button, a link), restores the panel as it was: per conversation, whether the panel was open, the question page one was reading, its scroll position, which of the two fields was open, and both unsent texts for every question, not only the visible one.
- Another conversation never shows those texts or that page, and neither does another account.
- The texts use the same storage mechanism and lifetime as the message field's own draft, so they survive a reload too.
- A question answered, closed or withdrawn while one was away is not reopened; an unsent text for it stays reachable as today, and a sent answer or clarification leaves no draft behind. Nothing is sent by returning, and an answer never reaches the wrong question or conversation.
- Returning does not take the focus from the message field.

## Acceptance Criteria

- [ ] Two conversations with a question each, both with half-written texts, back and forth at 1440 and 390 px, restore each panel's page, field and both drafts.
- [ ] The question settled while away does not reopen, while its unsent text stays reachable, and a sent answer or clarification leaves no draft.
- [ ] A reload restores the drafts and inner panel state for the same conversation and account.
- [ ] Two tabs do not overwrite each other's texts silently any worse than the message field does.

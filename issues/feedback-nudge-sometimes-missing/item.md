---
created: 2026-12-31
updated: 2026-12-31
type: bug
status: open
priority: normal
lane: unlaned
related: ['@lab-feedback-nudge-observation-window']
---

# A press outside a started feedback note sometimes shows no reminder

## Description

In Explain mode, a press outside the general feedback panel sometimes neither shows the *finish first* line nor is held back. Focus moves to the message field. The panel stays open and the text is kept.

`lab-explain-follow.spec.ts`, *general feedback releases the card and opens a part-free issue*, fails on `general-nudge` in about 1 of 15 runs with six workers (7 of 60, 5 of 80 and 1 of 60). `GeneralFeedback.tsx` has not changed since v0.5.0, so this is not new.

What was observed at the press: the target is the message field (`message-input`), outside the panel, its button and the explain bar; the note is filled; the blur and focus happen, so nothing prevented the `mousedown`; the nudge never appears. Waiting two animation frames between typing and pressing did not help, so a late render of the typed text is not the cause. The window listeners are registered in an effect without dependencies and in `ExplainMode.tsx`, both in the capture phase; their order changes with every render. That interaction is unproven and the first thing to look at.

## Acceptance Criteria

- [ ] The cause is shown, and a press outside a started note always shows the line and keeps focus.
- [ ] The case passes 100 times with six workers.

---
created: 2026-12-28
updated: 2026-12-28
type: bug
reporter: jari
status: testing
priority: normal
related: ['@question-panel-stays-empty']
---

# An answered question stays on screen for a moment

## Description

The person pressed an answer to an open question and nothing happened for a moment; then the question went away (maintainer, 28.12.2026, v0.3.0). In between, the choices looked as if they had not been pressed.

`send` in `BrowserConversation.tsx` calls `tell`, but the panel changes only when the history read afterwards carries `pending_answer` or no longer has the question. The wait is the round trip and the history read.

## Next action

Show the answer in the panel from the press itself, from the message the page is already sending, instead of a second record of what was answered. Do not shorten or lengthen timers.

## Acceptance Criteria

- [x] In the frame after the press the pressed question shows that it was answered, or has gone, and it cannot be answered again, also when the server and the history read are slow.
- [x] The question does not come back for a moment when the history is read, in an idle and in a working conversation.
- [x] A refused, failed or withdrawn answer brings the question back answerable, and the person's own text stays.
- [x] A question that was asked meanwhile is shown at once.
- [x] The rail and the count above the field agree with the panel.

---
created: 2026-12-28
updated: 2026-12-28
type: bug
reporter: jari
status: testing
priority: normal
---

# The question panel stays open and empty after the last answer

## Description

After the person answered the only open question, the question panel stayed open and said "No open questions." (maintainer, 28.12.2026, v0.3.0). They had to close an empty panel themselves. It has nothing left to say.

`OpenQuestionsList` shows the `empty` text, and nothing tells the panel in `ViewHost` that the list ran out.

## Next action

Close the panel when its last question goes, and give the space and the focus back as the panel's own close does.

## Acceptance Criteria

- [x] Answering the last question closes the panel, on a desktop and on a phone, and in a conversation seen by an invited person.
- [x] With questions left, the panel stays open and shows them; an answer given on a question's own page returns to the list.
- [x] The panel also closes when the agent closes the last question, but never while the person is reading a withdrawn question's reason or has unsent text in it.
- [x] The panel does not close because of a reload, a lost connection or a history that has not been read yet.
- [x] If the answer was refused or taken back, the question is offered above the field again and no text is lost.
- [x] Focus goes to the conversation, not to the start of the page, and closing does not open the phone's keyboard.

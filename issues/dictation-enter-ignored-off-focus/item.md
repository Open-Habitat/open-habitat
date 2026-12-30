---
created: 2026-12-30
updated: 2026-12-30
type: bug
reporter: jari
status: testing
priority: normal
preparation: ready
lane: unlaned
---

# Enter does not finish a dictation when focus is elsewhere

_Source: chat:2026-12-30/dictation-enter_

## Description

Dictation promises that Enter finishes it, but Enter often does nothing on a computer. The maintainer sees it already after starting a dictation with a mouse press on the microphone, and whenever focus has gone somewhere else meanwhile. Focus moves away very easily.

Two causes show in `web/src/components/composer/Dictation.tsx`:

- `useFocusOnStart` moves focus to Done only when nothing has focus or when the hidden field has it. A pointer press replaces the pressed microphone button, and browsers differ in where the press then leaves focus (Safari does not focus a clicked button at all; the press can land on a focusable ancestor such as the transcript).
- The document's Enter handler ignores the key whenever focus is outside the composer, even when it rests on something that has no use for Enter, such as the transcript scroller.

## Acceptance Criteria

- [ ] After starting with a mouse press, with the shortcut or from the keyboard, Enter finishes the dictation at once, in Chromium and WebKit
- [ ] Enter also finishes it after a press on the transcript, on empty places, on the live dictated text or bar, and after live updates
- [ ] A focused control, link, menu, dialog or another text field keeps its own Enter; dictation never takes it from there, and Enter never sends the message
- [ ] Focus is in the message field after Enter, with the caret after the dictated text
- [ ] A hold on the microphone, phones and the question page's own field work as before

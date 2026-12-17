---
created: 2026-12-17
updated: 2026-12-17
type: bug
reporter: jari
status: open
priority: normal
preparation: ready
lane: sidebar-search-esc-focus
---

# Esc in sidebar search moves focus to the search button instead of back to the composer

_Source: chat_

## Description

Observed on the test server (17.12.2026): while typing in the composer, the person opens the sidebar search, searches, and presses Esc. Focus moves to the sidebar's search button instead of returning to where the person was, the composer with the cursor where it was.

## Acceptance Criteria

- [ ] Esc in the sidebar search closes it and returns focus to the element that had it before the search opened (the composer, with caret position kept), when that element still exists.
- [ ] When the search was opened from the button by pointer or keyboard with nothing else focused, focus returns to the button as today.
- [ ] Same check for other sidebar popovers that take focus, if they share the mechanism.
- [ ] Browser test for both cases.

---
created: 2026-12-17
updated: 2026-12-17
type: bug
reporter: jari
status: testing
priority: normal
preparation: ready
lane: sidebar-search-esc-focus
---

# Esc in sidebar search moves focus to the search button instead of back to the composer

_Source: chat_

## Description

Observed on the test server (17.12.2026): while typing in the composer, the person opens the sidebar search, searches, and presses Esc. Focus moves to the sidebar's search button instead of returning to where the person was, the composer with the cursor where it was.

## Acceptance Criteria

- [x] Esc in the sidebar search closes it and returns focus to the element that had it before the search opened (the composer, with caret position kept), when that element still exists.
- [x] When the search was opened from the button by pointer or keyboard with nothing else focused, focus returns to the button as today.
- [x] Same check for other sidebar popovers that take focus, if they share the mechanism.
- [x] Browser test for both cases.

## Comments

### 2026-12-17T10:05:57Z · @agent

Reproduced with a synthetic browser fixture. The search button took focus on mouse down before the switcher could remember the preceding control. All rail layouts now use the same search trigger. Browser checks cover resuming a draft at its original caret and returning to the trigger after pointer or keyboard activation when there was no other focused control. On a phone, Escape closes only the search sheet and returns to the trigger in the still-open drawer when opened from the drawer itself. The account menu and section filter have independent focus handling and were left unchanged. Live acceptance is pending.

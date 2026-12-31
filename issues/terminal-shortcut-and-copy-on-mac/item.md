---
created: 2026-12-31
updated: 2026-12-31
type: bug
reporter: jari
status: testing
priority: normal
preparation: ready
lane: unlaned
---

# Opening the terminal and copying from it on a Mac

_Source: chat:2026-12-31/first-own-site-setup_

## Description

On a Mac, Ctrl+Alt+T did not open the terminal, and copying from the terminal did not at first work as the person expected (0.3.0, browser not recorded). Find out what the page tells a Mac user about both, which keys actually reach it in Safari and Chrome, and whether a selection can be copied with ⌘C.

## Acceptance Criteria

- [ ] The shortcut shown to a Mac user is one that works there, or none is shown
- [ ] A selection in the terminal copies with ⌘C in Safari and Chrome, also when the program in the terminal uses the mouse, or the page says how

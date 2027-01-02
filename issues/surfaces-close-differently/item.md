---
created: 2027-01-02
updated: 2027-01-02
type: bug
reporter: agent
status: open
priority: normal
related: ['@interface-motion']
lane: unlaned
---

# Panels, menus and the terminal close in different ways

## Description

Met while every surface was listed for the motion round `2027-01-02-panels-motion-1` (its `NOTES.md`, *Nykyisten pintojen viat*):

- On a phone the device's Back passes over two surfaces: the main menu and the terminal are not in the history, so Back leaves the conversation instead of closing them.
- The same arrow means widen, back and *Conversation* in different places; a view widens with one arrow and the editor with the opposite one.
- Three ways to close a panel end in three states: × forgets the previous view, *Conversation* hides it, Back keeps the choice.
- Esc works only while the focus is in the panel's own controls, not in the contents of a view.
- On a phone the terminal has two buttons that do the same.
- The list of outputs stays on top of the conversation after a view was opened from it.
- A short notice covers the Send button when the conversation reaches the right edge.

Expected: the newest surface closes first, by every means, and the way back is the same everywhere. It belongs together with building the chosen motion, which needs one order of closing as its ground; the first item is a defect by itself.

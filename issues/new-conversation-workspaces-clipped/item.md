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

# The start page squeezes the workspace buttons out of sight in a new conversation

_Source: chat:2026-12-31/new-conversation-workspaces_

## Description

In a new conversation in a workspace with a start page, the workspace buttons above the message field are squeezed into a scroll box of their own. In an ordinary laptop window (about 1 200 × 700 CSS px of conversation area) the box shows the workspace name and one row of buttons. The second row, with the remaining workspaces and *Others …*, is cut off behind the message field and nothing says it is there. Scrolling the box shows the second row but hides the workspace name instead. The start page above is cut in the middle of a card at the same time, so two scroll regions lie on top of each other.

The maintainer met it on an installation with eight workspaces and saw it as workspace names being hidden. The start page has taken the room that the buttons need.

## Acceptance Criteria

- [x] Every quick workspace button and *Others …* is visible and pressable without scrolling, with the start page present, from 1280 × 640 upwards, with one to eight workspaces and with long names
- [x] The start page yields the room: it is the only region that scrolls, and it is visible that it goes on
- [x] When the window is too low for everything (a phone, the on-screen keyboard, a large text size), the buttons get smaller or fewer in a way that shows there is more, instead of being clipped
- [x] Choosing another workspace, typing and the start page folding behind its line do not move the message field

---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: agent
status: in-progress
priority: high
related: ['@graduate-new-shell']
---

# An output cannot be read in a narrow desktop window

## Description

On the release candidate, in an ordinary desktop window 900 px wide with the sidebar open: open *Outputs* and an ordinary text file of eleven lines. The list keeps 460 px and the preview gets 68 px: its heading breaks into two or three letters a line and its text is 24 px wide and 7,787 px high, the first line out of sight. Three times in three, Finnish and English, light and dark. At 1024 px the preview has 132 px. At 1280 and 390 px it works, and folding the sidebar by hand gives the preview 364 px.

The places strip takes 76 px beside the sidebar, and the page chooses its layout by the window's width instead of the room it really has.

This stops the release of the new layout for everyone.

## Next action

Let the page decide from the room it has. Where the list and a readable preview do not fit side by side, show one at a time as the phone does, with its way back.

## Acceptance Criteria

- [ ] At every width from 761 to 1440 px, sidebar open and folded, a chosen output can be read: the preview is at least about 360 px wide or has the page to itself.
- [ ] Going between the list and the preview keeps the list's place and the focus, and works with the browser's back button as on the phone.
- [ ] Nothing changes at 1280 px and wider, or on the phone.
- [ ] The other pages with two panes are measured in the same sweep: Workspaces, Schedules, Settings, a conversation with an open side panel. What has the same fault is repaired or filed.

---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: agent
status: testing
priority: normal
related: ['@graduate-models-and-explanations']
---

# A grown explanation takes the click meant for the next button

## Description

Seen twice in two on the release candidate, at 1280 and 900 px: rest the pointer on *Editor* at the top right of a conversation until its explanation has grown, then move straight to the *Explain* button below it and click. The grown box covers the button and takes the click; nothing happens. After Esc, or after leaving the area, the click works. Explanations are now on for everyone, so an ordinary press can go astray.

## Next action

A grown explanation must never stand between the pointer and a control the person goes for. Prefer placing it where it covers no other control; where there is no such place, let it go as soon as the pointer moves towards or over a covered control.

## Acceptance Criteria

- [x] From any control with an explanation, moving to a neighbouring control and clicking it works the first time, at 1440, 1280 and 900 px.
- [x] The explanation can still be read and its own links pressed: moving the pointer into it on purpose keeps it open where it covers nothing.
- [x] Esc still closes it, and the keyboard and touch ways are unchanged.
- [x] A sweep test goes through the conversation's head, the message field's row, the sidebar and the workspace page, and finds no covered control that cannot be clicked.

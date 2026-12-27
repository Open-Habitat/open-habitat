---
created: 2026-12-27
updated: 2026-12-27
type: improvement
reporter: jari
status: in-progress
priority: normal
related: ['@graduate-new-shell']
---

# The sidebar's head is one row when all is well

## Description

The top of the sidebar has the *New conversation* button and below it a row of its own with the server's name, *Connected* and the button that folds the sidebar. The maintainer (27.12.2026, trying the new layout): the name and *Connected* are unnecessary there, and the fold button could stand on the same row as *New conversation*.

When all is well the row says nothing one needs, and it takes a row from the conversations.

## Next action

Remove the row in the ordinary state and put the fold button beside *New conversation*. What the row does today when something is wrong must not be lost: a broken connection, an incomplete list with its retry and similar states appear when they occur and leave when they are over.

## Acceptance Criteria

- [ ] In the ordinary state the sidebar's head is one row: *New conversation* with its shortcut, and the fold button. The list begins right below.
- [ ] A lost connection, reconnecting, and data that could not be read are shown in words with the same actions as today. Appearing and leaving, the notice does not move the row one is about to press more than it must, and a short blink of the connection does not make it flash.
- [ ] Folded, the button that opens the sidebar and *New conversation* are both within reach, and a problem with the connection is still seen.
- [ ] The server's name is still found: in the tab's title and in the account menu or Settings. Where the name led on a press is reachable otherwise.
- [ ] Screen readers still hear the connection's state change. Explanations and the UI reference match.
- [ ] The phone keeps what it needs, and is changed only where it shows the same row.

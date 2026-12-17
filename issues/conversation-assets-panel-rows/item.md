---
created: 2026-12-17
updated: 2026-12-17
type: bug
reporter: jari
status: open
priority: normal
preparation: ready
lane: conversation-assets-panel
---

# Views-and-files panel: earlier-conversation rows, download button, missing time, no reply action

_Source: chat_

## Description

Observed on the test server (17.12.2026) in a long conversation that continues an earlier one, in the conversation's views-and-files list (the "Näkymät ja tiedot" chip panel, `web/src/text/conversationAssets.ts` and its component):

1. Rows under the collapsible **Edellinen keskustelu · N** group render differently from the conversation's own rows: the icon sits on its own line above the title, and the date is a separate line under the size instead of being right-aligned on the title row.
2. The download button that appears on hover is not in the same place on every row.
3. Some rows show no time.
4. The rows have no way to reply to a view or file from the panel, although the view and file cards in the conversation offer that (`reply-view-file`). At least the conversation's own rows should have it.

## Acceptance Criteria

- [ ] Earlier-conversation rows use the same row layout as the conversation's own rows (icon left, title and size, time right).
- [ ] The hover download button sits in the same place on every row, without shifting the row.
- [ ] Every row shows its time, in the same format.
- [ ] A reply action is available on rows, matching the in-conversation card's action.
- [ ] Checked on desktop and phone width, light and dark.

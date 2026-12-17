---
created: 2026-12-17
updated: 2026-12-17
type: bug
reporter: jari
status: testing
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

- [x] Earlier-conversation rows use the same row layout as the conversation's own rows (icon left, title and size, time right).
- [x] The hover download button sits in the same place on every row, without shifting the row.
- [x] Every row shows its time, in the same format.
- [x] A reply action is available on rows, matching the in-conversation card's action.
- [x] Checked on desktop and phone width, light and dark.

## Comments

### 2026-12-17T10:23:27Z · @worker

Reproduced in a synthetic handoff and asset-list browser fixture. The earlier group’s link styling also matched the asset row links and download links. All groups now use the same row, with the size kept readable and one timestamp beside the title. The download stays in a reserved slot while actions appear on hover or focus; touch shows the actions without hovering.

### 2026-12-17T10:24:27Z · @worker

Synthetic Chromium checks passed at desktop and 390 CSS pixels in light, dark and high contrast, with pointer and touch. They cover alignment between the two conversation groups, timestamps and size fitting on a public row, and a view and file reply reaching the agent with the correct quote. Test-server verification is still pending.

## Decisions

### 2026-12-17T10:23:27Z · @worker

Reply from the current conversation’s list uses the same native notice as Reply on the conversation card. It is offered when that notice is loaded, including for a loaded older view version. Earlier-conversation rows can still open and download their items; the new conversation cannot send a reply to the earlier conversation’s notice.

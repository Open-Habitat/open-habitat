---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: found while preparing a prototype round
source_ref: taskfleet:01map0hx7ka8j3khs91wn7e0f8/rail-button
originating_run: 01map0hx7ka8j3khs91wn7e0f8
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-25
---

# Desktop rail: the server browser has no icon when collapsed and no button fill when expanded

## Description

In the rail the server browser is missing or drawn differently from its neighbours in two states of the desktop rail:

- **Collapsed rail:** Home, Outputs, Schedules and Agent access have an icon, the server browser has none (`browser` is undefined in `web/src/app/App.tsx` when `railCompact`). The rail also collapses by itself beside the workspace editor, so opening the editor removes the way to the browser.
- **Icon and tile steps:** the other places are white, bordered buttons. The browser's has no fill, because `button.sb-rail-item` in `ServerBrowser.css` sets `background: none` over the step's own surface. It looks like a disabled or empty place.

Seen in the synthetic lab at 1280 × 800.

## Quick Test

Collapse the rail: the server browser is among the icons, with its state mark. Expand it with ten conversations: its button has the same fill and border as the other places, in light and dark.

Related: @server-browser-hard-to-find. The chosen direction there may change the row; both defects exist whichever is chosen.

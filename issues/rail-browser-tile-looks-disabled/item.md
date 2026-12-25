---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: duplicate
priority: normal
provenance: other
source_ref: taskfleet:01map06f5tevdn4sgvagw7z477/rail-browser-tile-looks-disabled
originating_run: 01map06f5tevdn4sgvagw7z477
originating_run_kind: spinoff
closed: 2026-12-25
---

# Oma selain looks disabled in the rail's icon and tile rows

## Description

In the rail's icon row and tile row, *Oma selain* is the only place drawn without the light tile behind it, so it looks disabled beside Etusivu, Tuotokset, Ajastukset and Agentin käytössä. In the icon row it also has no visible name, so in a low window the browser's door is an unnamed, faded arrow.

Seen in the synthetic lab at 1280 × 800 (tiles) and 1280 × 680 (icons), light theme.

Cause: *Oma selain* is a `button.sb-rail-item`, and `background: none` in `web/src/components/ServerBrowser.css` removes the background that `.ah-place-icon` and `.ah-place-tile` give the links through `--i-bg`.

This is separate from the design choice in @server-browser-hard-to-find, but it is a likely part of why people do not see the button.

## Resolution

### 2026-12-25T07:55:32Z · @issuectl

Same defect as the second part of rail-browser-missing-collapsed, which is being fixed.

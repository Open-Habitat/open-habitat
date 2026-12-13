---
created: 2026-12-13
updated: 2026-12-13
type: bug
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:2026-12-13/bb-F3D6C7
lane: unlaned
preparation: ready
---

# The model chip's information pop-up is clipped under the sidebar

## Description

Seen in a maintainer recording on v0.1.16 (13.12.2026): the model chip in the conversation header's reading row (under the title) opens its 400 px information pop-up below the chip, but the pop-up grows leftwards from the chip's right edge, so on a desktop window with the sidebar open its left part (about 125 px) is clipped under the sidebar and the line starts are cut off.

Cause: `.md-pop` in `ModelPicker.css` is absolutely placed with `right: 0; width: 400px` and has no collision handling. It was designed for a right-aligned chip; a change on 12.12.2026 moved the chips into the left-aligned reading row.

Expected: the pop-up stays fully inside the conversation pane (and the viewport) wherever the chip sits, on desktop and phone.

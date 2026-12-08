---
created: 2026-12-08
updated: 2026-12-08
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:conductor-0812/rail-top-buttons-tooltips
lane: unlaned
preparation: ready
closed: 2026-12-08
---

# Wrong hover tooltips on the rail's top buttons

## Description

Maintainer report: the buttons at the top of the left rail show wrong mouse-over tooltips. Exact buttons and the wrong texts not specified; the investigation compares every top-of-rail button's tooltip with what the button does, on desktop and narrow layouts, with relevant experimental features on and off. Agreed next action: find and fix.

## Acceptance Criteria

- [x] Inventory desktop, collapsed and phone rail controls and relevant feature variants in [result.md](result.md).
- [x] Verify that compact controls show their own hover help without inheriting the rail's shortcut title, and that help follows the control across layout changes.

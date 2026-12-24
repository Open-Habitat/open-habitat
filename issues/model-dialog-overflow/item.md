---
created: 2026-12-11
updated: 2026-12-24
type: bug
reporter: conductor
status: fixed
priority: high
provenance: other
provenance_detail: lab layout audit
source_ref: lab:visual/D1
lane: unlaned
preparation: ready
closed: 2026-12-24
closed_by: audit
---

# Workspace model dialog overflows its popover and the window: lower models, thinking levels and Choose unreachable

## Description

Found by an automated layout audit of a test installation (product main c096a8eff, Chromium).

**D1 (H) – Malli model dialog overflows its popover and the viewport (F14).** `[data-testid=workspace-model-dialog]` is 1080 px
tall (1313 px at 390) inside `.ws-model-popover`, which is `max-height` 748 / 598 / 594 px with `overflow: visible`, and no
ancestor scrolls: the list continues below the card and below the window. At 1600×1000, 1280×900, 1000×800 and 390×844, light and
dark, the rows from the 4th-last model on, *Older models*, the eight thinking-level segments (`segment-off`…`segment-max`),
the two links, *Choose* (`model-commit`) and *Clear workspace choice* lie 16–480 px below the viewport. A mouse-wheel over the
dialog changes nothing (measured at 1280 and 390). Playwright reaches them only because `click()` scrolls programmatically.

## Resolution

### 2026-12-24T03:20:30Z · @audit

598f2ba21 gives .ah-popover.ws-model-popover its own vertical scroll in WorkspaceStrip.css, with regression coverage for reaching the footer.

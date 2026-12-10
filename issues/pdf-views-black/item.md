---
created: 2026-12-10
updated: 2026-12-10
type: bug
reporter: jari
status: fixed
priority: high
provenance: chat
source_ref: chat:pi-conductor/2026-12-10/pdf-black
lane: unlaned
preparation: ready
closed: 2026-12-10
---

# PDF views show only black on v0.1.14 (older offers still load)

## Description

Report from a user on a pilot installation running v0.1.14 (10.12.2026): PDF views show only black. Recently offered PDFs are black; older ones still load.

Lead to check first: v0.1.14 shipped `0e08d6d1f` (fix: paint offered views in the app theme while opening; `internal/gateway/view_bootstrap.go`, `web/public/theme-bootstrap.js`, `ViewPanel.css`), which paints the frame with the app canvas and opts streamed HTML into the matching color scheme. A PDF shown in the view or file panel (browser PDF viewer in a frame, or the file offer preview) may now get a dark canvas or a color-scheme that leaves the PDF page invisible, and "newer vs older" may reflect how the offer was stored (view offer vs file offer, content type, entry file). Reproduce in dark and light theme with a synthetic PDF offered both as a file and as a view.

## Resolution

### 2026-12-10T18:43:47Z · @issuectl

Fixed the missing PDF image decoders used by file-offer previews. Synthetic reproduction and verification are in result.md.

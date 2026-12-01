---
created: 2026-12-01
updated: 2026-12-01
type: bug
reporter: jari
status: fixed
priority: normal
provenance: conductor
provenance_detail: Jari's report in the conductor conversation 1.12.2026
lane: unlaned
closed: 2026-12-01
commits:
- hash: d92027a96
  summary: open raster images and fit previews to the panel
- hash: 0b0089550
  summary: refresh generated UI references
- hash: 3ac569418
  summary: share full-size viewing across file surfaces
---

# An image does not open properly from the file browser

## Problem

An image selected in the workspace file browser does not open properly. Raster files were sent to the UTF-8 text reader and refused; SVG previews did not fit tall images to the panel height.

## Acceptance Criteria

- [x] Raster images open from the workspace file tree without going through the text-only reader.
- [x] Editor, offered-file and attachment previews fit the whole image and provide full-size scrolling.
- [x] Focused tests cover formats, desktop/phone widths, both themes, save retention and read-boundary refusals.

## Result

The file browser now previews PNG, JPEG, GIF, WebP and AVIF through a bounded, read-only image operation under the existing editor authority. SVG stays in the inert text-backed preview. Both fit the whole image and offer full-size scrolling.

[Verification and decisions](result.md).

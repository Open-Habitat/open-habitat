---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: untriaged
priority: normal
provenance: test
source_ref: taskfleet:01maks22gg26psttkqm5bk3rsw/gate:shared-attachment-only-image-fallback
originating_run: 01maks22gg26psttkqm5bk3rsw
originating_run_kind: spinoff
---

# A dropped image without a caption can become a placeholder in shared history

## Description

The ordinary Chromium gate on `8801e5d823ab939c3c0337d55f69a8e9ed8cc83f` failed `web/tests/multiplayer.spec.ts:390` at desktop width 1440. In the attachment-only drop iteration, the third participant-message row appears but `img.ah-history-image` never appears. The accessibility snapshot shows the first two participant images and only `Kuva · image/png` in the third row. The focused case expects both the sender and owner to see the image without a caption, as they do for a captioned image.

Determine whether this is lost content, lazy rendering, or a stale fixture; preserve intentional deferred loading for genuine large media and verify the ordinary small image stays visible on both sides.

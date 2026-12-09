---
created: 2026-12-09
updated: 2026-12-09
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:conductor-0812/view-white-flash-dark-theme
lane: unlaned
preparation: ready
closed: 2026-12-09
---

# Opening a view in the dark theme flashes a white screen until it loads

## Description

Maintainer report 9.12.: offered views (view cards opened beside the conversation or in a new tab) are dark once loaded in the dark theme, but until they open and load the whole area is white. Large prototype views (8–10 MB) take a few seconds, so the white flash is long; it is very disturbing and blinding. Expected: the frame, the loading state and the new-tab page use the current theme's background from the first paint.

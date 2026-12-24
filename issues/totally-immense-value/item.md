---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Lab finding 20
source_ref: taskfleet:01makxax1rtm5qyptw2rgej8wh/lab-finding:20
originating_run: 01makxax1rtm5qyptw2rgej8wh
originating_run_kind: spinoff
preparation: ready
---

# Server browser cannot render common scripts on a minimal Ubuntu host

## Description

On a minimal Ubuntu host, open a page in the server browser that declares Japanese, Chinese, Korean or Arabic and uses system font fallback. Text appears as boxes because the installed browser has no fonts for those scripts. A fresh install and an upgrade should both try to install the fallback fonts, without making the browser or host installation depend on their availability.

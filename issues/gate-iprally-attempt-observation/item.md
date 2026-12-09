---
created: 2026-12-09
updated: 2026-12-09
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: v0.1.14 synthetic browser release gate failure
source_ref: taskfleet:01m9e94ppqs85310jg7vndna51/release-gate:gate-iprally-attempt-observation
originating_run: 01m9e94ppqs85310jg7vndna51
originating_run_kind: spinoff
---

# IPRally recovery gate can lose the login response body

## Description

In the v0.1.14 browser gate at b3a20437d, the IPRally recovery test could observe the login POST response but Chromium returned no data to Network.getResponseBody. The assertion should check the attempt the UI actually uses without depending on Chromium retaining the response.

---
created: 2026-12-09
updated: 2026-12-09
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: v0.1.14 synthetic browser release gate failure
source_ref: taskfleet:01m9e94ppqs85310jg7vndna51/release-gate:gate-server-browser-missing-card
originating_run: 01m9e94ppqs85310jg7vndna51
originating_run_kind: spinoff
---

# Server browser request card missing in the release gate

## Description

In the v0.1.14 browser gate at b3a20437d, the server-browser journey showed the agent reply but could not find the turn’s browser card. This prevents the journey from checking the card’s visit record and takeover controls.

---
created: 2026-12-26
updated: 2027-01-02
type: bug
status: open
priority: normal
provenance: other
source_ref: taskfleet:01marj7awj8pjzhg1rhv9698nw/finding:rail-tiles-narrow
originating_run: 01marj7awj8pjzhg1rhv9698nw
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# The rail's labelled place tiles are cut off in a narrow window

## Description

In a window about 820–1000 px wide the rail is 296 px. With one workspace and few conversations it shows the places as labelled tiles, and the five tiles are wider than the rail: the last one ("Agentin käytössä" in Finnish) and the end of the search row's key hint are cut off at the rail's edge.

Observed 26.12.2026 when the production `WorkspaceRail` was drawn with invented content at 820, 900 and 1000 px; at 1280 px, where the rail is 356 px, everything fits. It has not been checked in the running application.

To reproduce: one workspace, one conversation, Finnish, a window 900 px wide and 900 px high. `.ah-places-tiles` ends to the right of `.ah-rail`.

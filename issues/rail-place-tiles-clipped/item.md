---
created: 2026-12-26
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01marj7awj8pjzhg1rhv9698nw/finding:rail-tiles-narrow
originating_run: 01marj7awj8pjzhg1rhv9698nw
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
---

# The rail's labelled place tiles are cut off in a narrow window

## Description

In a window about 820–1000 px wide the rail is 296 px. With one workspace and few conversations it shows the places as labelled tiles, and the five tiles are wider than the rail: the last one ("Agentin käytössä" in Finnish) and the end of the search row's key hint are cut off at the rail's edge.

Observed 26.12.2026 when the production `WorkspaceRail` was drawn with invented content at 820, 900 and 1000 px; at 1280 px, where the rail is 356 px, everything fits. It has not been checked in the running application.

To reproduce: one workspace, one conversation, Finnish, a window 900 px wide and 900 px high. `.ah-places-tiles` ends to the right of `.ah-rail`.

## Resolution

### 2027-01-01T23:36:26Z · @issuectl

Already repaired by the new shell's places strip: 58adaa506c67761864a5727e92360194e57b5763 and 01fe7657c16688644bb887912881d8a35f64600a moved the places into the 76 px strip with short labels, and 67064319158919610d1726a45e6f096e61e2be70 made that shell the only shell. The tile step that overflowed no longer renders; the browser case measures Finnish and Japanese at 390, 760, 900 and 1280 px and finds every place inside the rail.

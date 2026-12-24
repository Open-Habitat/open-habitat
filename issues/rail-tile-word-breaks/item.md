---
created: 2026-12-11
updated: 2026-12-24
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: other
provenance_detail: lab layout audit
source_ref: lab:visual/D4D8
lane: unlaned
preparation: ready
closed: 2026-12-24
closed_by: audit
---

# Rail tiles break words and the phone drawer and menu icon misalign

## Description

Found by an automated layout audit of a test installation (product main c096a8eff, Chromium).

**D4 (M) – Rail's labelled tiles break words (F1, F2).** At viewport heights where the rail top row shows labels (observed at
1600×1000, and at 1280×1000 in my first exploratory capture; at 900 px high the row is icons only) *Schedules* wraps as
"Schedule / s" and *Agent resources* as "resource / s" in a 58 px box.

**D8 (L) – Two alignment faults (F7, F8).** At 390 the conversation menu's icon sits 11 px left of the centre of its 40×40 button
(also at 1280/1600 with a panel open); in the 390 drawer the *Home* row overlaps *Close navigation* by 178 px².

## Resolution

### 2026-12-24T03:20:30Z · @audit

17404c3c5 fixes tile minimum word widths, menu centring and drawer clearance in AdaptiveRail.css and components.css with adaptive-rail regression cases.

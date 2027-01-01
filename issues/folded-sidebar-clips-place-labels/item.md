---
created: 2026-12-27
updated: 2027-01-02
type: bug
status: open
priority: normal
provenance: other
provenance_detail: Observed in the synthetic browser lab
source_ref: taskfleet:01maw50wc208n5w7cqp91b3se4/observation:folded-sidebar-clips-place-labels
originating_run: 01maw50wc208n5w7cqp91b3se4
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Folded sidebar clips the names of its places

## Description

Open Workspaces in the browser lab at desktop width and fold the sidebar. The links for places such as Workspaces and Schedules break the names into narrow fragments and cut off the last line. Browser and Search, which are buttons, use the whole strip and remain readable. This reproduces at 1440 px in Finnish and English and was present before the sidebar header changed.

## Next action

Keep icon-and-name place links as wide as their neighbouring buttons when the sidebar is folded. The compact icon-only rule for old rail links still makes these labelled links a 32 px square. Check that the full place names and their focus indicators fit the folded strip.

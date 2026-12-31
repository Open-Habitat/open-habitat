---
created: 2026-12-31
updated: 2026-12-31
type: bug
status: untriaged
priority: low
provenance: other
provenance_detail: Observed in the synthetic browser lab
source_ref: taskfleet:01mb54r9qj8c3caf4m2a12wwsx/lab-observation:handoff-heading-level
originating_run: 01mb54r9qj8c3caf4m2a12wwsx
originating_run_kind: spinoff
---

# The handoff card skips a heading level in a conversation

## Description

Open a conversation with a handoff offer. Its main title is level 1, but the offer title is level 3 without a level-2 heading introducing it. In heading navigation a screen-reader user encounters a subsection without its parent. The synthetic browser lab reproduces this with axe heading-order on the unchanged offer title; no worker is needed. Make the handoff title fit the conversation heading hierarchy without changing its visual weight.

---
created: 2026-12-29
updated: 2026-12-29
type: bug
reporter: jari
status: in-progress
priority: normal
provenance: chat
source_ref: taskfleet:01mb01k2rcxkk0884dsg4h3n7h/report:header-status-blinks-on-send
originating_run: 01mb01k2rcxkk0884dsg4h3n7h
originating_run_kind: spinoff
---

# Conversation header status briefly disappears when sending

## Description

In a live conversation waiting for background work, Send briefly replaces the waiting chip with the unknown mark before showing the same wait and then active work. Preserve the display during routine send refreshes without preserving stale controls or hiding a failed read. Show a process name rather than a command snippet in the chip.

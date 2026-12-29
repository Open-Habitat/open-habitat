---
created: 2026-12-29
updated: 2026-12-29
type: bug
reporter: jari
status: in-progress
priority: normal
provenance: chat
source_ref: taskfleet:01mb01k2rcxkk0884dsg4h3n7h/report:composer-loses-focus-to-transcript
originating_run: 01mb01k2rcxkk0884dsg4h3n7h
originating_run_kind: spinoff
---

# Pointer actions leave the conversation editor unfocused

## Description

On desktop, pointer Send can leave focus on the button, and clicking an empty transcript gutter while writing can move focus to the scroller so Space scrolls instead of typing. Preserve the editing flow without breaking text selection, intentional transcript focus, or phone behavior. Return focus to the editor when the last answer closes the question panel on desktop.

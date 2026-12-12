---
created: 2026-12-12
updated: 2026-12-12
type: task
reporter: jari
status: done
priority: normal
lane: unlaned
preparation: pending
closed: 2026-12-12
closed_by: conductor
---

# Prototype: the editor as one of the right-side modes

Jari 12.12.2026: the editor opens on the left of the conversation, while everything else opens on the right. The editor could be one of the right-side modes. Prototype it. Rounds per the prototype workflow; next action is round 1.

## Decisions

### 2026-12-12T06:29:29Z · @jari

(via conductor) Jari 12.12.2026, round 1: direction 2 Yksi paikka (the editor is the right-side slot's one resident like a view; a new one replaces it, Takaisin returns). The editor's file browser need not be shown all the time; riff that part. Next: round 2 on the file tree within Yksi paikka.

### 2026-12-12T06:47:04Z · @jari

(via conductor) Jari 12.12.2026, round 2: direction 3 Polku (path segments in the editor bar open the folder's files; new file at the end of the list; no permanent file tree), within round 1's Yksi paikka. Together these are the specification; implementation is editor-right-slot.

## Resolution

### 2026-12-12T06:47:04Z · @conductor

Jari chose Yksi paikka (r1) and Polku (r2); implementation editor-right-slot.

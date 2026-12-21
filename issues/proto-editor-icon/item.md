---
created: 2026-12-12
updated: 2026-12-21
type: task
reporter: jari
status: done
priority: normal
lane: unlaned
preparation: pending
closed: 2026-12-12
closed_by: conductor
---

# Prototype: a new icon for the editor

Jari 12.12.2026: redesign the editor's icon. Rounds per the prototype workflow; next action is round 1.

## Decisions

### 2026-12-12T04:42:53Z · @jari

(via conductor) Jari 12.12.2026, round 1: Kynänkärki is a good idea but the drawing failed; Kursori is good and the fallback choice. Next: round 2 riffing both (better pen-nib drawings, Kursori variations, maybe a combination).

### 2026-12-12T06:27:42Z · @jari

(via conductor) Jari 12.12.2026, round 2: the pen nib works only with a hand holding it, otherwise it is not recognised; more Kursori variations wanted. Next: round 3 riffing a hand with a pen nib, and more cursor variations.

### 2026-12-12T06:36:35Z · @jari

(via conductor) Jari 12.12.2026, round 3: K7. Implementation: editor-icon-k7.

## Resolution

### 2026-12-12T06:36:35Z · @conductor

Jari chose round 3 K7.

## Comments

### 2026-12-21T21:21:37Z · @audit

Already closed; keep closed. `editorin-ikoni-3` K7 is the long cursor, not the pen or block cursor. `c1b53a59c` (v0.1.16) put the four text strokes and tall right-hand caret in the shared `editor` glyph in `web/src/components/Icon.tsx`.

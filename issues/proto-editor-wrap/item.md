---
created: 2026-12-12
updated: 2026-12-23
type: task
reporter: jari
status: done
priority: normal
closed: 2026-12-23
preparation: pending
---

# Prototype: the editor without horizontal scrolling

Jari 12.12.2026: a household user finds that the workspace editor has to be scrolled sideways, which disturbs her. Prototype how to solve it (for example soft wrap on by default, a visible wrap toggle, wrap per file type, a wider editor). Rounds per the prototype workflow; next action is round 1.

## Decisions

### 2026-12-12T04:43:42Z · @jari

(via conductor) Jari 12.12.2026: the person who reported it does not use VS Code; she uses Habitat's own CodeMirror 6 editor, which has no line wrapping at all (round 1 found the same on phones). Conductor's call: CodeMirror 6 wraps lines, every file, on desktop and phone; code-server settings unchanged. Built directly as editor-codemirror-wrap; the round's code-server directions are parked.

## Comments

### 2026-12-21T21:21:37Z · @audit

Shipped; recommend closing. The code-server alternatives in `editorin-rivitys-1` targeted the wrong editor. `d2514c8d7` (v0.1.16) adds `EditorView.lineWrapping` to the shared `CodeMirrorEditor.tsx` extensions without a width or file-type condition. No code-server preference or toggle is needed.

### 2026-12-23T19:14:31Z · @conductor

Closed 23.12.2026: shipped or superseded, see the audit comment above.

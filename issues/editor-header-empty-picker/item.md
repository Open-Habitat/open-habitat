---
created: 2026-12-13
updated: 2026-12-22
type: improvement
status: testing
priority: normal
provenance: chat
source_ref: chat:editor-header-empty-picker
lane: editor-picker
preparation: ready
---

# Make files discoverable when opening an empty editor from the conversation header

## Description

Confirmed twice on 0.1.17. The opening tooltip describes the split and hard-codes a keyboard shortcut. CodeMirror loads, then shows an empty pane. The Työtila root control looks like a heading; EditorPath starts closed and no directory read is requested. No evidence of a backend failure. Recommend Avaa editori / Open editor for hover, a recognizable Tiedostot / Files disclosure, and showing the existing Polku picker on explicit blank header launch. Keep file and folder links, existing documents, dirty buffers and resident frames intact. Test dismissal, reopen, read failure and retry. Do not select a file on behalf of the user.

## Decisions

### 2026-12-14T09:13:17Z · @maintainer

Interactive prototype only. No production changes before choosing the design.

### 2026-12-22T12:46:21Z · @conductor

Jari 22.12.2026 on round 2026-12-14-tyhja-editori: direction 1 Polku. A blank launch from the conversation header opens the existing EditorPath picker; plus the description's recommendations (Avaa editori / Open editor tooltip without a hard-coded shortcut, recognizable Tiedostot / Files root instead of Työtila). Next action: implement in production.

## Comments

### 2026-12-21T21:46:27Z · @audit

Drawn in round 1 (`2026-12-14-tyhja-editori`), not chosen, not shipped. No second round: it would redraw an unanswered question. Keep this open; closing would drop a confirmed problem.

- Production still has it: `BrowserDocument.tsx` sets EditorPath's `reveal` only for folder links, so a blank header launch leaves the picker closed. `workspaceEditor.ts` still has the long tooltip with Ctrl+Alt+K, and `editorPath.ts` still labels the root Työtila.
- Waiting for the choice: 1 Polku, 2 Kansiot (the round's recommendation) or 3 Haku.
- Context the round does not mention: on 2026-12-12 Jari chose Polku and no permanent file tree for moving between files (`proto-editor-right-panel`, round 2). Kansiot shows a tree only while no file is open, so it can coexist with that choice, but it adds a second way to browse. Polku reuses the existing one.
- Not covered by the round: a blank VS Code pane.

The round was rebuilt from today's components and passed the shared check (72 captures). Outside git: `/var/tmp/agent-keep/2026-12-14-tyhja-editori/` (`offline.html`, `shots/`).

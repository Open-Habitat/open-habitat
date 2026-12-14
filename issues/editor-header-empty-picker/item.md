---
created: 2026-12-13
updated: 2026-12-14
type: improvement
status: open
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

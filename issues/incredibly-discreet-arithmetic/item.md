---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
source_ref: taskfleet:01mavbrh4c6n1mqpk16efsg97b/switcher-click-focus
originating_run: 01mavbrh4c6n1mqpk16efsg97b
originating_run_kind: spinoff
---

# Closing Search does not return the caret to the draft after clicking its rail button

## Description

Opening conversation search by clicking the places strip can take focus away from an unfinished draft. After Escape, focus lands on the Search button, so typing does not continue at the draft's caret. The older search door left the editor's focus alone on a mouse press, and the keyboard shortcut still gives the editor back on Escape.

Reproduced on `v0.2.0` with `new-shell` enabled: start a draft, put the caret after its first letter, click the Search place, type a query and press Escape. The dialog closes, but the draft editor is not focused. The same browser assertion fails with the new shell as the only shell. Keep normal button focus when no editor had focus or when opening with the keyboard.

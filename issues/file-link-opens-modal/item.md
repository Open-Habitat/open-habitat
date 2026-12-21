---
created: 2026-12-20
updated: 2026-12-21
type: bug
reporter: jari
status: testing
preparation: ready
priority: normal
lane: editor
---

# A file link outside the workspace opens in a modal viewer instead of the editor

## Description


Observed by Jari on a pilot installation (20.12.2026, v0.1.21): an agent's file link of the form `…/workspaces/<ws>?conversation=pi:<id>#~%2Freports%2F<name>.md%3A1` (a `~/`-path with line number, i.e. in the person's home but apparently outside the workspace) opened in a modal window, which Jari calls legacy behaviour. Expected: the file opens in the editor, like workspace files.

Investigate: which code path produces the modal for `~/` links (and for absolute paths), whether the editor can open home files outside the workspace for that person, and whether the agent guide's statement ("other files open in a read-only viewer") is the cause or the intended design. If the editor can open the file, make home-path links open there (with the line); keep a viewer only for files the editor cannot open, and say which in the result. Do not include the pilot's file names or workspace IDs anywhere public.

## Decisions

### 2026-12-20T10:13:07Z · @conductor

Conductor 20.12.2026: take the recommendation. Links outside known workspaces open the existing read-only viewer in the editor pane beside the conversation, not in a modal, for both editor choices; keep line selection, permission errors and any open editor document. Editable home-file links (VS Code home-file scope) stay a separate later option if the maintainer needs editing.

---
created: 2026-12-12
updated: 2026-12-12
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: chat:2026-12-12/folder-link-empty-editor
lane: unlaned
related: ['@editor-right-slot']
preparation: ready
closed: 2026-12-12
---

# A link to a folder opens an empty editor with nothing in the path bar

## Description

Observed by the maintainer on a pilot installation (12.12.2026): an agent's reply linked a folder inside a workspace in backticks (a relative path ending in `/`, inside a gitignored folder). Clicking it opened the editor, but the editor showed nothing: no file, and the path bar (Polku) was empty.

Expected: a link to a folder opens the editor slot with Polku's folder list at that folder, so the person can pick a file (images open in the read-only viewer as file links do). A folder that does not exist or cannot be read says so instead of an empty editor.

Check also the same link when the folder is gitignored and when it is outside the workspace (the read-only viewer path).

## Acceptance Criteria

- [x] Folder links open the right Polku list at desktop and phone widths, including Git-ignored folders.
- [x] Missing or unreadable folders report the problem; readable folders outside workspaces list their immediate entries read-only.
- [x] The web checks and touched browser specs pass, with evidence in [result.md](result.md).

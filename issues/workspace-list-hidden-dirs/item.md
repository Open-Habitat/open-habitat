---
created: 2026-12-21
updated: 2026-12-21
type: bug
status: open
priority: normal
lane: workspace-list-hidden-dirs
preparation: ready
---

# Hidden directories under ~/src appear as workspaces

## Description

On a pilot installation the sidebar and `open-habitat agent workspace list` show `.taskfleet-worktrees` (an empty directory under `~/src` that Taskfleet tooling created) as a workspace of kind `directory`. A dot-directory under `~/src` is tool state, not a project the person made.

Expected: directories under `~/src` whose name starts with `.` are not listed as workspaces in the sidebar, the new-conversation picker or `agent workspace list`. Existing conversations whose working directory lies inside such a directory keep working and stay readable (they can still resolve their workspace by path); only discovery and listing skip them. Other storage code (`storage_breakdown_linux.go`, `views_linux.go`) already skips dot-names.

Confirmed bug with one clear expected behaviour: approved for a focused fix and regression check.

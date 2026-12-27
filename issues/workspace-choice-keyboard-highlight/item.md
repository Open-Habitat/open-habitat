---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: in-progress
priority: normal
provenance: chat
source_ref: taskfleet:01maw5at2a6fwj65jgbvz200m9/workspace-choice-keyboard-highlight
originating_run: 01maw5at2a6fwj65jgbvz200m9
originating_run_kind: spinoff
---

# Keyboard workspace choice is hard to distinguish from the selected workspace

## Description

## What happened

In a recording from a test installation in dark mode, typing a workspace prefix with `#` in the first message opened two matches. The workspace already chosen stayed green in the quick choices and was labelled “Now selected” in the popup; the match Enter would choose was marked only by a nearly indistinguishable darker fill. The caret stayed in the composer. After the switch, the pointer resting on a different quick button left it shaded as well.

## Cause

The `#` match uses a surface shade for both keyboard and mouse movement. Quick buttons use a green focus ring next to a green selection border. The More list uses the same fill for hover and selection. None of those treatments reliably separates where the keyboard is from what has already been chosen.

## Next action and acceptance

- Use the existing green selection, blue composer focus and neutral pointer-hover treatments. The Enter target of `#` and the current workspace must remain distinguishable even when they are the same row.
- A stationary pointer neither moves the keyboard target nor adds a competing hover while navigating by keyboard. Pointer movement and clicking still work; Enter alone commits the keyboard target, without changing how typed workspace names are completed.
- Verify both themes, desktop quick buttons and compact More and `#` lists. Focus remains visible when scrolling and has at least 3:1 contrast against the adjacent surface.

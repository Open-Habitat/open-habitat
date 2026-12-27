---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: testing
priority: normal
related: ['@editor-selection-high-contrast']
---

# Selected text is hard to see in the editor by day and night

## Description

Selecting text in a Markdown file in the editor is hard to see in the ordinary themes (maintainer, 27.12.2026, dark theme, on a test installation). `editor-selection-high-contrast` repaired this for High contrast only.

Read from the code, not yet measured: the ordinary theme draws the selection with `--ah-accent-soft`, which in Night is close to the background, and `.cm-activeLine` has a solid fill that lies over the selection's layer, so on the line with the cursor the selection is covered.

## Next action

Make the selection plain to see in Day and Night with the approach High contrast already has, and check the same in the other places where one selects text in a file: the read-only viewer, the Markdown preview, and the workspace editor's (code-server) theme.

## Acceptance Criteria

- [x] In Day and Night a selection stands out from the background, also on the line with the cursor, over several lines, over changed and merged lines, and when the editor has lost the focus.
- [x] Selected text and syntax colours stay readable (at least 4.5:1).
- [x] Search matches and matching brackets are still told apart from the selection.
- [x] High contrast is unchanged.

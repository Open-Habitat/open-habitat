---
created: 2026-12-12
updated: 2026-12-12
type: bug
reporter: jari
status: fixed
priority: normal
lane: unlaned
preparation: ready
closed: 2026-12-12
---

# Habitat's own editor scrolls sideways: CodeMirror 6 has no line wrapping

Habitat's own editor (CodeMirror 6, `web/src/components/CodeMirrorEditor.tsx`) has no line wrapping, so long lines of prose scroll sideways, on desktop and always on phones (`proto-editor-wrap` round 1 found `EditorView.lineWrapping` missing). A household user finds this disturbing.

## Done criteria
- CodeMirror 6 wraps long lines (`EditorView.lineWrapping`) for every file, desktop and phone, with wrapped lines indented sensibly and line numbers unaffected.
- Cursor movement, selection and search work across wrapped lines; no horizontal scrollbar for text.
- code-server (the VS Code choice) is unchanged.
- A unit or browser test for a long line in a Markdown file at 1280 and 390 px; web unit suite green.

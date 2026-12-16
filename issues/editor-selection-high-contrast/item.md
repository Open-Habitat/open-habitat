---
created: 2026-12-16
updated: 2026-12-16
type: bug
reporter: jari
status: testing
priority: normal
provenance: chat
preparation: ready
lane: unlaned
collision: [web/src/components/CodeMirrorEditor.tsx]
---

# Editor text selection is invisible in the high contrast theme

# Editor text selection is invisible in the high contrast theme

## Description

User feedback 16.12.2026 from a pilot installation: in the built-in text editor (CodeMirror), selecting text works, but in the High contrast theme the selection highlight is practically invisible, so the person cannot see what is selected. Day and Night are fine.

Expected: in High contrast the selection (focused and unfocused editor, and multiple selections) is clearly visible against the editor background and keeps the selected text readable, using the theme's tokens rather than a hard-coded colour. Check the other selection-like highlights in the same editor (search matches, matching brackets, active line) in High contrast too, and the conversation's own text selection if it shares the cause.

## Comments

### 2026-12-16T05:53:52Z · @sol

- In High contrast, select text in a source file on desktop and phone, then move focus to another editor control. The green highlight and dark text should remain readable.
- On desktop, double-click one word, then Ctrl/⌘-double-click another. Both ranges should stay visible; the active line has a white left edge.

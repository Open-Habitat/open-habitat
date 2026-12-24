---
created: 2026-12-12
updated: 2026-12-24
type: improvement
reporter: jari
status: testing
priority: normal
lane: unlaned
preparation: ready
---

# Editor icon: Kursori K7

Replace the editor icon with round 3 direction K7 of `proto-editor-icon` (round `design-system/prototypes/rounds/2026-12-12-editorin-ikoni-3`, result in `issues/proto-editor-icon/result.md`), Jari 12.12.2026.

## Done criteria
- `Icon.tsx`'s editor glyph is K7 at every size; every place that shows it (conversation header editor button closed and open, Avaa editorissa in turn changes, settings) uses it; it stays distinct from the terminal and file icons at 16 px.
- Storybook/visual references updated; web unit suite and touched specs green.

## Comments

### 2026-12-24T03:20:30Z · @audit

c1b53a59c uses K7 in Icon.tsx, including the 2.4 cursor stroke. The recorded unit run did not check visual distinction at 16 px. Compare the production icon with terminal and file at 16 px in the header, turn changes and Settings.

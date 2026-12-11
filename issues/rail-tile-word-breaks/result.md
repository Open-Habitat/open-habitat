# Result

Reproduced in `web/tests/lab-adaptive-rail.spec.ts` (all four failed before the fix):

- Tile labels at 1280 × 1000 and 1600 × 1000, light and dark: a word split across lines
  (`overflow-wrap: anywhere` in a tile column of about 58 px), and in Finnish one word wider than its tile.
- 390 phone: the conversation menu's icon sat 11 px left of its button's centre (a button shown as
  `inline-flex` with no centring; the desktop menu with a panel open had the same fault), and the drawer's
  Home row overlapped its close button by 178 px² (the title row was shorter than the 40 px button floating
  over it).

Fix: tile columns are at least as wide as their longest word (`minmax(min-content, 1fr)`) and the label no longer
breaks inside words; the conversation menu button centres its icon; the drawer's head makes room for the close
button. The spec asserts no word wraps or clips, the tile row stays within the rail, the menu icon is centred
and the drawer rows clear the close button.

## Decisions for later review

- Tiles take unequal widths when one label is long. Alternative: shrink the label font (the type scale's floor is the
  meta size, so not allowed) or ellipsise (loses text). Unequal widths keep every name whole.
- If the tiles' summed longest words ever exceed the rail's width the row would overflow; the spec guards this at
  the named sizes. No fallback step was added.

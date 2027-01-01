# Result: the folded sidebar keeps place names whole

Already repaired on today's main by
`c0dd608fbf976d5b3bc890640ec9d8aee84bd0df` ("fix(web): let labeled places
fill the folded sidebar", 27.12.2026). That commit stopped applying the old
icon-only 32 px home square to the new shell's labelled `.ah-nsp-place`
links, so the folded strip keeps its 76 px width and place names wrap only at
word boundaries. It shipped in the 0.3.0 layout change.

## Verification

- `web/tests/lab-rail-place-labels.spec.ts` measures place boxes and labels
  at 900 and 1280 px folded, and at 390, 760, 900 and 1280 px open, in Finnish
  and Japanese (the longest shipped place names), in both themes.
- At every width each place box lies inside the rail and every label fits its
  own box (`scrollWidth <= clientWidth`, `scrollHeight <= clientHeight`).
- No browser case failed on today's main: the fault was already repaired by
  `c0dd608f`. No new code was needed.

## Limits

The old adaptive rail's unused `RailPlaces` tile code remains in the tree;
this result does not delete it.

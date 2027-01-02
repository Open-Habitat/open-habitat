# Result

- The two halves of the conversation's split jump control keep the floating secondary button's opaque ground at rest (`--ah-surface`), hover (`--ah-surface-hover`) and press (`--ah-surface-press`), in light, dark and contrast, without changing its layout or the single floating button.
- The other floating controls were checked: the single floating buttons already use the opaque secondary ground, while the jump status pill and **Palaa tähän** sheet draw their own opaque surface behind their controls.

## Proof

- `web/tests/split-jump-surface.spec.ts` puts a long reply's text behind the split, verifies the text geometrically overlaps it, and composites each half's computed background through its ancestors to the split at rest and on hover in light, dark and contrast at 1280 and 390 px with device scale factor 2. Before the fix the first measurement reported alpha 0.06 for the text button over a transparent split; after the fix it passes, including 3 consecutive repeats and once more after rebasing onto main.
- `scripts/test-web-fast.sh`: 3309 Vitest tests, TypeScript and Biome checks passed.
- Focused Chromium `conversation-ends.spec.ts`: 8 passed; the existing refused-write case flaked once under the focused run and passed on rerun.
- Captures of desktop and 390 px in light and dark with a reply's text behind the button are kept outside the repository for the conductor.

## Changelog

- The split **Next unread / To the end** jump button no longer lets the conversation text show through it.

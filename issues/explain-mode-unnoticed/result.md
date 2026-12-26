# Result

Four rounds so far, all under `design-system/prototypes/rounds/`. Round 1
(`2026-12-25-selitan-loytyminen-1`) chose *Ihmetellessä*; round 2
(`2026-12-25-selitan-loytyminen-2`) chose *Kasvaa* with its proposed times;
round 3 (`2026-12-26-selitan-loytyminen-3`) chose *Kiinnitetty*. Round 4
(`2026-12-26-selitan-loytyminen-4`) chose *Nosto*, to be seen on every
component in a video before it is implemented. Its `NOTES.md` has the placement rules, the
costs, what the implementation of all four rounds needs and the open questions.

One component, `PinnedNote`, holds on all 37 kinds of place tried. The axis is
how the box and its control belong together.

1. **Viiva** (recommended): a frame, a line and a box. The box can stand clear
   of the message field, a bar or a menu, and the frame shows how far the
   control reaches. It costs three drawn parts, and the line can cross a
   neighbour.
2. **Nokka**: the box touches the control with a beak and nothing else is
   drawn. It does not show the extent of a large thing, and it covers part of
   the message being written.
3. **Nosto**: the control and the explanation are one raised green surface.
   Impossible to miss, but it competes with the primary button's colour.

For the maintainer: which look, and, still open from round 2, whether the
agent may open an explanation by itself when the person has just asked. The
latter is a new authority.

Build: `node design-system/prototypes/build-round.mjs rounds/2026-12-26-selitan-loytyminen-4`.
Checked with `check-round.mjs` (72 captures), and in a sandboxed frame with the
view content policy: every box of every version, light and dark, at 1280, 900,
760 and 390 px, stayed on the screen, left its own control uncovered and
reached it. Touch was emulated; no real phone, screen reader, Safari or
Firefox was used.

No product code changed. The first acceptance criterion waits for the choice,
the second for the implementation.

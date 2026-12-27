# Result

The pointer explanation box no longer stands over another control and takes
its press. The dialog rule already kept the box outside a dialog and clear of
the dialog's controls; the same placement rule now runs for every box.

- The box keeps its current place when that covers no other control, so
  nothing changes where nothing is covered.
- When its place would cover a control, it tries nearby clear sides around
  its control (below, above, right, left, aligned with the control), keeping
  the existing rail and menu side preference. A dialog still places the box
  outside its bounds or leaves it out when no clear outside place fits.
- When no side is clear, the box keeps its previous place without intercepting
  the pointer (`pointer-events: none`) and lets go as soon as the pointer
  moves toward or reaches what it covers. The control underneath receives the
  first press, while the box's own row stays usable where nothing is covered.
- The chosen grow times, near-corner alignment, still-pointer hold, leaving,
  Esc, typing, scrolling, keyboard and touch rules are unchanged.

## Changelog

Explanations no longer cover the next button or take its click.

## Evidence

- `web/src/components/ordinaryPlace.test.ts`: pure placement tests for the
  unchanged clear place, growth corner, moving clear of a covered control,
  fallback coverage report, dialog outside placement and reduction, and rail
  side placement. `OrdinaryExplanations.test.tsx` adds the pointer crossing a
  box that covers nothing, keeping it open while its own row is pressed.
- `web/tests/lab-ordinary-explanations.spec.ts` now sweeps the conversation
  head, the message field's row, the sidebar and the workspace page at 1440,
  1280 and 900 px, and checks from Editor to Explain below it that the first
  press starts Explain mode. Passed 10 cases with 2 picture cases skipped; the
  same six sweep cases fail on the previous placement, reporting controls
  blocked by the explanation box.
- `./scripts/test-focused.sh --area web` after rebasing onto main: biome,
  typecheck and 354 files / 3,136 tests passed.
  `python3 scripts/generate-ui-reference.py --check` passed after
  regenerating the UI reference.

## Limits

- Chromium against the synthetic host only; no live installation or other
  browser was tried. The sweep checks the box's hit target with
  `elementFromPoint` at every overlapped control and the targeted press is a
  real pointer press.

## Decisions for later review

- **One placement rule.** The dialog's outside-and-clear rule became the general
  `placeBox` rule rather than a second avoidance path. Dialog help keeps its
  stricter no-fallback behaviour; ordinary help keeps its old place when no
  clear side exists and then yields the pointer.
- **Covered boxes let pointer events through.** Marking a fallback box
  `data-covered` with `pointer-events: none` guarantees a covered control gets
  its press even before the pointer-move release lands, and leaves the box's
  own row pressable wherever it covers nothing.
- **Review level: self-review.** Browser UI placement and pointer handling
  only; no contract, daemon, session or authority boundary changed.

# Attention-sound quality, round 2

The ten current attention sounds (production's `web/src/app/soundSynth.ts`,
imported as is) beside three candidate sets that take on, cumulatively,
the structure measured in the macOS system sounds. Under every row: the
nearest reference's measured numbers and plots (never its audio) beside
the same numbers for the current and the candidate sound. The decision
material is in `issues/attention-sounds-quality/` (`research.md`, "Round
2", and `result.md`, "Kierros 2").

## Files

- `measure.mjs`: the measurement, one self-contained file, so that a Mac
  can run exactly the same code on its system sounds; its opening comment
  lists what it returns.
- `remote-measure.sh`: prints the script that measures
  `/System/Library/Sounds/*.aiff` on a Mac in a temporary directory and
  removes it; only JSON numbers come back.
- `macos-measurements.json`: those numbers, 14 sounds.
- `compare.mjs`: our sounds by the same measure, beside the macOS numbers.
  The build embeds its results in the page.
- `candidates.mjs`: the candidate renderer and recipes; its opening comment
  says what each set changes and which measured gap it answers.
- `round.tsx`, `round.css`: the page, from production components
  (SoundEmblem, ControlButton, Icon, the sound texts, the volume curve).
- `build.mjs`, `check.mjs`: build and check.

## Build and check

From the repository root, after `npm ci --prefix web`:

```
node design-system/prototypes/rounds/2026-11-29-aanet-laatu-2/build.mjs
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/rounds/2026-11-29-aanet-laatu-2/check.mjs \
  design-system/prototypes/dist/2026-11-29-aanet-laatu-2/offline.html <out-dir> [--quick]
node design-system/prototypes/rounds/2026-11-29-aanet-laatu-2/compare.mjs
./design-system/prototypes/rounds/2026-11-29-aanet-laatu-2/remote-measure.sh \
  | ssh <mac> 'timeout 300 bash -s'      # re-measure the reference
```

## Reproducing in the product

The chosen set replaces the recipes in `soundSynth.ts` under the same ids.
The renderer stages it needs beyond production's: a per-mode bloom (rise
time constant) on the fundamental, the tick modes, upper-mode decay as
tau·ratio^−alpha, no damping curve, no box filter and no early taps, and
four allpasses into the FDN instead. The fingerprints in
`soundSynth.test.ts` change with it.

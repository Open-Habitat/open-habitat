# Result: narrow-window place labels are no longer clipped

Already repaired by the new shell's places strip. `58adaa506c67761864a5727e92360194e57b5763`
and `01fe7657c16688644bb887912881d8a35f64600a` moved the places into a 76 px
strip (`NewShellPlaces`, with short labels from `newShellText`), and
`67064319158919610d1726a45e6f096e61e2be70` ("feat: make the new shell the only
shell") removed the old adaptive rail from the application. The narrow-window
`.ah-places-tiles` step that overflowed at 820–1000 px is no longer rendered.
It shipped in 0.3.0.

## Verification

- `web/tests/lab-rail-place-labels.spec.ts`, shared with
  `folded-sidebar-clips-place-labels`, trims the synthetic world to one
  workspace and one conversation and checks Finnish and Japanese at 390, 760,
  900 and 1280 px, open and folded at the desktop widths, in both themes.
- Every visible place box and its full label stays inside the rail. At 900 px
  the strip is 76 px and the names stay within it; no `.ah-places-tiles` row
  is rendered.
- Review pictures are in `~/.local/state/oh-conductor/day-0102/narrow/after/rail-*`.
- No code changed here; the old `AdaptiveRail.tsx` `RailPlaces` remains unused
  code rather than being removed in this repair.

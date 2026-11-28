# Result

The composer's action row (Liitä, Komennot, Tiedosto, Sanele) no longer
shows hover or focus help. Liitä dropped its React Aria tooltip,
Komennot and Tiedosto are plain buttons without `TooltipButton`, and
Sanele lost its own CSS tooltip with the shortcut. Each button keeps its
accessible name (Lisää liite, Komennot, Tiedosto, Sanele), and Sanele
keeps `aria-keyshortcuts`. Other tooltips in the product are unchanged,
including the composer's stop, send and mode controls.

What is lost with the help: the visible hints "kirjoita myös / tai @
kentässä", "Ctrl/⌘+P avaa valitsimen" and Sanele's shortcut with
"napauta / pidä pohjassa". The shortcuts themselves still work.

## Try it

Write in the composer and hover or tab to Liitä, Komennot, Tiedosto and
Sanele. Nothing appears over the text. On a phone width, while Pi works,
the row shows icons only and screen readers still read each name.

## Checks

- `web/tests/dictation-bar.spec.ts`: a new test hovers each of the four
  buttons past the warm-up time, checks that no `role="tooltip"` appears,
  that there is no `title` or `aria-describedby`, and that each button is
  found by its accessible name. It also runs at 390 px while Pi works, with
  the labels hidden. It replaces the old Sanele tooltip test.
- Passed: `scripts/test-web-fast.sh`; the focused specs dictation-bar,
  speech-input, lab-icon-tooltips, browser-conversation, and the lab specs
  lab-composer-area (including the attach @a11y axe audit) and
  lab-explain-mode.

# Header Lukema built · 12.12.2026

Direction 4 (Lukema) of round `2026-12-12-otsakkeen-ahtaus-1` fixed the conversation header and panel layout. The follow-up fixes D7 and the remaining offer-title break.

## Follow-up: workspace tiles and offer titles

- At 390 px the icon, sound and model tiles put each glyph next to its label and give the value the full second row. The model tile is slightly wider. Production tokens, existing model names and accessible labels are unchanged.
- An offer title wraps at word boundaries instead of fragmenting a word to fit beside the floating actions. A word too wide for the whole title box gets an ellipsis. The full title is still selectable, is shown in its tooltip and remains in the open/close control's accessible name.
- `lab-workspace-header-c2a.spec.ts` measures the three primary values at 390 px in Finnish and English and checks the strip with axe. `header-offer-panel.spec.ts` measures every title word on a constrained card next to an open panel at 1280 px and checks the full title in the tooltip and accessible name. Both geometry assertions failed on the old layout, and both changed specs passed three repeats each. The offer layout, selection and tooltip specs and the workspace model dialog spec passed. Synthetic Chromium evidence: `/var/tmp/agent-keep/header-narrow-crowding/remainder/`.
- The full focused web check is green (298 files, 2557 tests, no unhandled errors), including the separate repair for the pre-existing session-read rejection. The whole browser suite and clean gate were not run. The layout diff received a focused self-review of geometry, selection, affordances and evidence; it does not change actions or state.

## What changed in Lukema

- `AgentHeader` draws the title row (activity dot, title, panel buttons, ⋯) and
  under it the reading row `.ah-head-read` (workspace, Git, context ring, model,
  and the open-machine marker), at every width. A column of 520 px or more
  keeps Opas, Rinnakkain and Paneeli beside the title; a narrower column
  (`HeaderLayout.tsx`, `NARROW_COLUMN`) and the phone have them as ⋯ rows.
- Selitä, Tiedot, rename, a new title, the recap and archive/close are only
  rows of the ⋯ menu. Deleted with their buttons: `ArchiveControls` (the
  component; `archiveAction` stays), `ExplainToggle` and its card X05, the
  retitle arrow animation, the `HeaderShortening` hook, its seven `data-shorten`
  steps and the separator.
- Phone: activity dot 32 px, the title button at least 32 px high with two
  lines, the readout button at least 32 px (D6).
- D3: the view panel bounded its width against the window, not the room beside
  the rail, so at 1000 px the conversation got 205 px (64 px after shrinking the
  window). `ViewSplit` now reports its own width and `ViewHost` bounds the panel
  and its default half against that; the conversation keeps 360 px. With that
  the composer's controls do not meet at the narrowest column.
- Specs: `header-lukema.spec.ts` (1600 and 1280 with the editor open, 1000 with
  the rail, 1000 with the editor, 390), `header-offer-panel.spec.ts` (offer panel
  at 1280 and 1000: column width, header, composer) share `header-geometry.ts`
  (title width, overlaps, clipping, 24 px targets on a phone). About 35 specs
  that pressed the removed buttons go through `conversation-view.ts`
  (`pressHeaderRow`, `expectHeaderRow`, `openHeaderPanel`); the lab header specs
  are rewritten for the two-row header. `design.md` describes Lukema.

## Measured (Chromium, production build, synthetic host)

| | 1600 editor open | 1280 editor open | 1000 rail | 390 |
|---|---|---|---|---|
| title button | 361 px | 361 px | 504 px (whole) | 202 px, 2 lines |
| header height | 87 px | 87 px | 87 px | 88 px |

Nothing overlaps or is clipped in any of them; every header target on the phone is
at least 24 px (the activity dot 32 px, the readout 32 px, the title 39 px). Evidence
(not in git): `/var/tmp/agent-keep/header-narrow-crowding/` (screenshots, lab capture).

## Checks run

Web unit suite in full (298 files, 2556 tests pass; the run still exits 1 on the
known unhandled `/auth/session` rejections that also occur on main). Browser,
all green, small worker counts: header-lukema, header-offer-panel, lab-desktop-header
(five widths, axe), lab-phone-header, browser-conversation, native-history, the
archive and rail specs, the explain specs (lab-explain-mode/-follow/-coverage), worker-view,
agent-views, own-machines, browser-shell/-terminal, workspace-editor,
lab-editor-syntax and the other specs that name the header. Not run: the whole browser
suite and the clean gate (by instruction); the Storybook build.

Review: a UI-only change (no session, contract, daemon or authorization change), so
a focused self-review plus one independent reviewer (GPT-6 Astra via consult-llm) on the
production diff. It found three real defects, all fixed: the worker model chip could
not shrink in a 360 px column, Opas had no explain card from the menu, and the onboarding
strip still named the removed ? button. It could not run git, so it read the final tree.

## Decisions for later review

1. **Explain from ⋯ only.** What: the toggle (a second press ended the mode) is gone;
   the mode ends with Stop or Esc. Alternative: keep an icon beside the title in wide
   columns. Why: the brief says Selitä is in ⋯, and the bar already has Stop.
2. **Close and archive in ⋯.** What: an empty conversation's Sulje and the archive
   control are menu rows at every width; a refusal is the row's reason, and the old
   "archive state could not be checked" inline notice is the row's disabled reason.
   Alternative: keep Sulje as an icon. Why: same as the phone; one place.
3. **The panel button that opened a panel can disappear.** Opening Rinnakkain at
   1280 px narrows the column under 520 px, so Rinnakkain, Paneeli and Opas move into
   ⋯; the panel closes with its own X or the ⋯ row. Alternative: measure the window
   instead of the column. Why: the brief says below 520 px, and the same width must
   always give the same header.
4. **The open-machine marker is in the reading row**, and on a phone stays where it
   was (next to the title). Alternative: the first row. Why: it is a reading, and
   the first row is the title's.
5. **Retitle spin animation is gone**; the three dots beside the title still show a
   title being made. Alternative: spin the ⋯ icon. Why: the arrow lived in the
   removed button.
6. **Worker header** (`WorkerHeader`) shares the reading row: Git, PR, context,
   model in that order, as before, now under the title.
7. **Regenerated UI reference** also took in other workers' unrelated drift (editor
   line wrapping, composer, multiplayer text) because the generator reads the tree.
8. **Keep the three tiles on one row on a phone.** An extra tile row would give names more space but push the workspace actions down. Put values below the glyph and label instead, reserve a little more width for the model, and omit the secondary default suffix on the phone; accessible button names still carry it.
9. **Keep whole words ahead of conserving title height.** When a word cannot fit beside the action corner but fits below it, let it wrap down instead of cutting it or moving the actions. Ellipsis is the fallback for a word that exceeds the entire title box.

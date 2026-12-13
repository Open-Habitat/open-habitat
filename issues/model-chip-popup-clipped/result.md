# Result: Keep header pop-ups inside the conversation pane

The model information card and desktop Git popover use React Aria positioning
with the conversation pane as their boundary. The model disclosure is still
read-only, and Escape still returns focus to the desktop chip or the phone
facts row. The fallback Details card for workers and other headers now sizes
against its own pane too. The workspace link and context-page toggle do not
open anchored pop-ups; the composer's model selector is separate.

## Verification

- Before the fix, the model card started at x=287 while the open conversation
  pane started at x=356. The adjacent Git card also crossed the pane edge
  (x=215 in the original lab scenario).
- The browser regression checks all four edges and that the anchored card
  still overlaps its trigger horizontally. It covers the rail open and
  collapsed at 1440 px, and the facts menu at 780 and 390 px, including
  a 480 px-high viewport. It also checks Escape and focus restoration.
- Focused Chromium runs passed three times: `lab-model-menu`, `lab-phone-header`,
  `lab-git-status`, `title-regeneration`, `worker-view`, and the read-only model
  case in `browser-conversation` (12 cases per repetition, including axe checks).
- `test-focused.sh --area web` passed Biome, TypeScript and all 2,571 tests.
- Synthetic screenshots and matching HTML in both themes are outside git at
  `/var/tmp/agent-keep/model-chip-popup-clipped/` (1440, 780 and 390 px).
  No live installation was tested.
- Focused self-review: checked the geometry, keyboard behavior and separation
  from the model picker. No independent review: this is client layout and
  transient disclosure UI, with no change to sessions, contracts, daemon state
  or authorization.

## Decisions for later review

- **Phone model card:** anchor it to the visible facts row instead of keeping
  a separate bottom offset. This uses the same collision handling as desktop
  and lets the card scroll internally in a short viewport.
- **Phone Git:** preserve the existing sheet, but switch to it at the facts
  row breakpoint rather than anchoring a desktop popover to a hidden button.

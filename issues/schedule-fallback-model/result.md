# Result: prototype round 1

Waiting for the maintainer's choice. No product code has changed.

Round: `design-system/prototypes/rounds/2026-12-25-ajastusten-varamalli-1` (`NOTES.md` has the findings in the code, the costs and the calls for a video). Axis: where the person says what happens when a schedule's model cannot be used.

1. **Ajastuksessa**: per schedule, under its own model.
2. **Yhteinen** (recommended): once above the list, and a schedule may differ. An empty subscription fails all of its schedules at once, and one choice also covers schedules agents create later.
3. **Ajosta**: from the failed run, for this run or from now on.

Every direction shows choosing, the schedule's row and page, and a morning with one run done by the fallback and one where neither model worked.

## Proof

- `build-round.mjs`, then `check-round.mjs`: 152 captures over three directions, light and dark, 1440 and 390 px, with a clean console and no requests.
- A separate browser script tried the page's controls at 1280 and 390 px: choosing, saving, removing, differing, continuing a run once or from now on, Run now, pause, acknowledge, changing the model, opening a run, and the keys. The page also worked in a `sandbox="allow-scripts"` frame.

## Limits

- Switching the model in the middle of a Pi conversation was not tried. Habitat uses `set_model` only in an empty conversation today, so this is the first thing to prove when building.
- The view assumes the host records both models and the reason for the switch on a run. It records one model today.

## Decisions for the maintainer

1. Which direction.
2. Whether the fallback may continue a run that had already begun. Recommended: yes, in the same conversation.
3. Whether a shared fallback may be billed by use. Recommended: yes, when the choice says so plainly.

## Decisions for later review

- **Continue the same conversation, not restart.** Alternative: run the prompt again. A restart could send the same message twice.
- **One fallback, no chain.** Alternative: an ordered list. When two providers are out, the person should hear about it.
- **Chat-only models stay listed but cannot be chosen**, as in today's schedule model setting. Alternative: hide them. Hiding would not say why a connected plan is missing.
- **The schedule page shows Model and Fallback rows** in place of today's button for changing the model. Alternative: keep the button. The fallback needs its model beside it.

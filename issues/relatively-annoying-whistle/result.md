# Result

The Git step's abort action now precedes the onboarding frame. Its position
therefore does not depend on whether the Git panel is reading, showing an
existing identity, offering the identity form, or reporting a read error.
Other steps and the logout confirmation behavior are unchanged.

## Verification

Tested the working tree carried by this issue's fix commit:

- `OH_WEB_WORKERS=2 ./scripts/test-focused.sh --area web`: static checks,
  typecheck and all 2,430 unit/component tests passed.
- `OH_BROWSER_WORKERS=2 OH_LAB_WORKERS=2 ./scripts/test-focused.sh --area browser
  --spec lab-onboarding-abort.spec.ts --spec pi-onboarding-race.spec.ts`:
  the existing race spec passed. The new geometry checks passed, but the first
  broad axe scan found pre-existing Git-step heading/landmark defects. Filed
  `notably-hushed-weather` through intake, unlaned. The final axe scope is the
  affected abort interaction, not the unrelated panel semantics; that check
  and all six new cases pass on the focused rerun.
- Final Playwright runs with `--repeat-each 3`, two workers and 0–60 ms response
  jitter: 27 lab cases passed (abort geometry plus the narrow composer/status
  spec), then all 6 onboarding race cases passed.
- The new spec holds the Git response until the abort button has been measured
  and the pointer placed. Existing identity, suggested identity and read-error
  responses must preserve all four button dimensions within half a pixel at
  1280 and 390 px. Clicking the original coordinates must open logout rather
  than advancing onboarding. No wall-clock delay stands in for the read.
- Focused self-review of the JSX placement, scoped spacing and tests: no session,
  contract, daemon state or authorization change; an independent review was not
  warranted. The race spec's obsolete layout-warning comment was updated.
- `git diff --check`, `issuectl doctor --json` and project-view validation pass.
- Integration replay encountered only a documentation conflict: main had already
  rephrased the same broken-link examples. Kept main's equivalent wording.
  After replay, all three touched/added specs passed again through the focused
  runner (9 lab and 2 ordinary cases). The first ordinary launch found port
  16409 occupied; rerunning the complete selection with port base 19400 passed
  without disturbing the existing listener. Logs: `post-rebase*.log`.

Synthetic lab screenshot/static HTML pairs are outside git under
`/var/tmp/agent-keep/relatively-annoying-whistle/`, named
`<width>-<existing|suggested|error>-<reading|settled>.*`.
Desktop existing-identity and phone suggested-identity views were inspected.
Logs are alongside. No live-server verification or full suite/gate was run.

## Decisions for later review

Move this step's abort above the frame instead of guessing a minimum panel
height. Identity text, a form and errors can have different heights and wrap
at phone widths; placing the action before that content preserves the click
target without hiding content or reserving a large blank panel. It remains in
normal document flow, keyboard accessible, and uses the existing spacing tokens.
The deliberate transition to another onboarding step can still reposition it.

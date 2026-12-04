# Result

## Cause and fix

The synthetic phone reproduction measures navigation targets at 44 CSS px,
with a 53 px row pitch, not 120 CSS px. Screenshot pixels are not CSS pixels.
The main defect was the desktop rail's two independent scroll regions on the
phone: the workspace section reserved 13.5rem while conversations received
only the remaining space. At 390 × 640 the conversation edge chips covered
the heading; workspace rows disappeared under their stationary filter.

The phone drawer now uses the existing short-window single-scroll layout for
both lists. Navigation and the account control stay outside that scroller.
Navigation targets remain 44 px, with a 2 px gap rather than 9 px. No menu,
new control, or desktop layout was introduced.

The quiet-section crowding calculation retains the workspace floor as a CSS
custom property even when the single-scroll layout removes the actual minimum
height. Selected rows are revealed in the shared scroller when the selection
changes, rather than scrolling a non-scrolling inner region. Resize-driven
updates do not pull that shared scroller away from the person's reading place.

## Verification

Revalidated against main at `62eb7f1589d41da0872383733875bdc496d6fc26`,
with the saved patch reviewed and applied to that base. No prior worker's test
result was reused.

- New `lab-phone-rail-lists.spec.ts`: 390 × 844, six workspaces, six
  conversations; checks 44–48 px navigation targets, compact row pitch, at
  least six fully visible list rows, the first workspace in sight, shared
  scrolling without edge chips, access to the last workspace, the smaller
  390 × 640 viewport, and revealing a selected workspace below the fold.
- Running that spec against unchanged base production code failed: row pitch
  was 53 rather than at most 48, and both inner lists scrolled independently.
- Updated the old phone-region test to require shared scrolling, while retaining
  its automatic quiet-fold and selected-conversation visibility assertions.
  Its former independent-workspace-scroll assertion described the defect;
  desktop independent scrolling remains covered by the unchanged desktop cases.
- `OH_BROWSER_WORKERS=2 ./scripts/test-focused.sh --area browser` with
  `--spec` for `lab-phone-rail-lists.spec.ts`,
  `lab-rail-scroll-region.spec.ts`, `lab-adaptive-rail.spec.ts`,
  `workspace-count-rail.spec.ts`, and `lab-rail-state-motion.spec.ts`:
  **24 passed**. Capture run used `OH_VISUAL_CAPTURE=1`.
- Both added/changed specs repeated with Playwright `--repeat-each 3`, through
  `scripts/browser-suite-lock.py`, two workers and 0–60 ms reply jitter:
  **21 passed**.
- `./scripts/test-focused.sh --area web`: static checks and **2,441 tests
  passed across 283 files**.
- `issuectl doctor --json`, `python3 scripts/validate-project-view.py`, and
  `git diff --check`: passed.

Review: focused self-review of the CSS, crowding/reveal calculations, and
regression assertions, plus visual inspection of before/after captures.
This is browser layout and scroll behavior only; sessions, daemon state,
contracts and authorization are untouched, so no independent model review
was required or run. Desktop rail regressions passed, including keyboard
selection, crowded and ordinary layouts, language/theme variations and motion.

Evidence is synthetic, not a live installation or physical-phone test. Fresh
PNG/static-HTML pairs are outside git under
`/var/tmp/agent-keep/phone-rail-nav-crowds-lists/`:
`before-390x844`, `before-390x640`, `after-390x844`, `after-390x640`.
At 640 px, workspace rows require scrolling past the conversations, but no
heading is covered and neither list is trapped in a separate strip.
The full browser suite, clean gate and deployment were intentionally not run.

## Decisions for later review

- Use one shared list scroller on the phone, as requested, rather than reducing
  the workspace floor while retaining two competing scrollers.
- Keep all four navigation rows and the workspace filter's own row. Collapsing
  navigation into a menu or moving the filter into its heading would make more
  room, but those are redesigns, not necessary to fix the clipping. No such
  design choice was made.

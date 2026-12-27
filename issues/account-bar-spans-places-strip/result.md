# Result

The account bar's top line now runs from the window's left edge across the places strip to the sidebar's right edge, and the places strip ends at that line and scrolls above it. The expanded desktop rail uses two columns and three rows: the strip occupies the first column above the footer, the header and scrolling conversation regions stay in the second column, and the account footer spans both while its contents keep their previous position in the sidebar column. The collapsed rail and the phone drawer are unchanged.

## Evidence

- Before and after lab captures are in `/var/tmp/agent-keep/account-bar-spans-places-strip/` (`bar-before-*` and `bar-after-*`), written by `web/lab/capture-account-bar.mjs`: 1440 and 1280 px, light and dark, sidebar open and folded, and 1280 × 500.
- `web/tests/lab-sidebar-account.spec.ts` now asserts the shared bar's geometry: it spans the rail at 1440 and 1280, the strip ends at its line and scrolls above it in a low window, the account menu fits whole at 500 px high, and the folded account control remains reachable with the bar spanning the rail.
- `./scripts/test-focused.sh --area browser --spec lab-rail-scroll-region.spec.ts --spec lab-workspaces-page.spec.ts --spec lab-sidebar-account.spec.ts --spec settings-width-sweep.spec.ts`: passed. `lab-workspaces-page` had one unrelated archive-count failure on the first run (240 instead of 120) and passed on rerun (6 passed, 1 skipped).
- The new geometry test passed with `--repeat-each 3` and `OH_BROWSER_WORKERS=2`.
- `./scripts/test-focused.sh --area web`: biome, typecheck and 3119 unit/component tests passed; the generated UI reference did not change.

## Changelog

The account bar and its divider now span the places strip and the sidebar, and the places strip stops above them and scrolls in a low window.

## Decisions for later review

- The account control stays in the sidebar column with its existing padding; only the bar's boundary extends across the strip, so nothing else moves.

# Result

A real phone-layout #185 loop is reproduced and fixed. The issue is ready for
maintainer testing. The original reporter's exact click sequence is unknown;
this is a confirmed reachable cause of the same error, not proof that their
particular session took this path.

## Cause and fix

At 390 CSS pixels, start with six quiet conversations, open the second one,
reopen navigation and rename it. Reduce the available height while its name
field stays open. Ordinary rows are 40px high; the rename row is 34px. Folding
Hiljaiset keeps the selected row but removes the others. The crowding hook
replaced its expanded-list measurement with that shorter selected row,
decided everything fitted, unfolded, measured the ordinary first row again,
and folded again. Its every-commit layout effect called `setCrowded` until
React threw #185.

The row sample now comes from the expanded list only. A folded list retains
that sample, including when its selected row is being renamed. This fixes the
feedback source rather than postponing the same oscillation to another frame.

An application error page now replaces the router's developer page. It has a
localized explanation and a reload button, never displays the thrown value,
and logs the original error to the console. The route error element handles
errors caught by the data router; an outer React boundary also covers the
standalone pages. The existing specialized chunk-load boundary is unchanged.
There was no separate client render-error reporting transport to preserve.

## Evidence

All browser evidence is synthetic host-backed Chromium, not a live account or
Safari acceptance. WebKit was not installed in the lab. Diagnostic builds used
Vite's unminified output; the temporary build setting is not part of the change.
The first attempt at source maps was rejected by the production fixture-marker
check, so investigation used unminified output instead.

- Before the fix: 42 count/height combinations, each swept from 420 to 940px,
  did not reproduce the loop. Repeating with a selected quiet conversation
  also did not reproduce it. This ruled out a simple height-only trigger.
- A diagnostic consultation with `gpt-6-astra` suggested the heterogeneous
  rename-row measurement. That suggestion was verified in the browser, not
  accepted on model opinion. An earlier Anthropic consultation failed before
  returning an answer.
- The rename journey produced #185 at 390 × 945 on the earlier base and at
  390 × 924 after integrating the independent phone-list fix at
  `521ea7a01ed354b2a2b8433fd4a7507a90566c20`. The readable bundle stack points
  to `useRailRegions` calling the crowding callback from its layout effect.
- The durable `lab-phone-quiet-rename.spec.ts` failed against that main code
  with the measurement guard removed, replacing the editor with the error
  page. With the guard restored it passes, retaining the draft across folding,
  expansion and further typing.
- The boundary tests cover an ordinary render exception, an actual nested
  layout-update loop, standalone recovery, console reporting and a reload
  rather than remounting the failed subtree.
- The browser boundary test injects one layout failure without a production
  test seam, verifies diagnostics stay out of the page, runs axe, and reloads
  back to usable navigation. Its phone screenshot was inspected.

Evidence is retained outside git at
`/var/tmp/agent-keep/phone-react-185-render-loop/`: `rename.log`,
`main-rename.log`, `regression-red.log`, `browser-green.log`, `web.log`,
`repeat.log`, the sweep logs and diagnostic scripts, and the synthetic
`phone-error.png` / `phone-error.html` pair. No reporter capture was copied.

## Final checks

On the integrated base above plus the runnable changes committed as
`4a3191c37` and `355e03ebc`, using the normal minified build (no runnable changes
between these checks and those commits):

- `./scripts/test-focused.sh --area web`: passed; 284 files, 2445 tests, plus
  static/catalog/component checks.
- Focused browser run with `OH_BROWSER_WORKERS=2`: 12 passed. Specs:
  `lab-phone-quiet-rename`, `lab-phone-render-loop`, `lab-phone-header`,
  `lab-rail-scroll-region`, `lab-phone-rail-lists`.
- Both added specs repeated three times through `browser-suite-lock.py`, with
  two workers and 0–60ms reply jitter: 9 passed.
- The phone journey exercises rail opening/closing, conversation switching,
  the waiting-section workspace filter, text filtering, header facts and the
  terminal panel. Existing header cases cover the other compact menus.
- `git diff --check`, project-view validation and `issuectl doctor`: passed.

No whole browser suite, clean gate, Go tests or live deployment were run;
the change does not touch host behavior, sessions or a contract.

## Review and decisions for later review

Focused self-review of the final diff was proportionate: one measurement guard
and an isolated presentation boundary, with a demonstrated red/green browser
regression. Checked that folded measurements cannot replace the expanded
sample, expansion can refresh it, existing chunk failures keep their special
handling, and both router and standalone errors have recovery. No session,
daemon or authority code changed.

- Keep the expanded measurement rather than add a debounce or disable folding:
  those alternatives either retain the oscillation or remove useful behavior.
- Reload the document on an unexpected render failure rather than retry the
  same mounted state. The fallback intentionally has no shell/Explain-mode
  dependency, since that subtree may be what failed.
- Keep diagnostics in the console, not in the page; no new reporting service.

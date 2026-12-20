# Result

Resources now takes its background from the router's committed entry, not the last rendered rail. It carries the full location and state. Settings section changes keep the view underneath Settings. An open or close from a stale render cannot turn into its opposite.

## Regression proof

`web/tests/rail-place-creation-race.spec.ts` clicks Resources in a microtask queued by the `?conversation=new` history push. That lets the router finish committing on the same stack, but does not wait for the next render. At the second click the spec checks both the new query in the URL and the old workspace in the DOM. The creation POST response is held until Resources is visible. The test then releases it, observes the returned conversation's exact status request before any close, checks that Resources is still open, and closes it to the same conversation with an enabled message field.

With the old application code, the ordering and open-overlay assertions passed but the new conversation's status request timed out. The test distinguishes the stale return route from a slow click or a delayed POST.

A data-router Vitest case also proved that a committed but unrendered Settings section change lost the conversation underneath when the fix used the old origin's entry key. The current fix uses the same Settings backdrop rule for the rendered view and the committed target. The test now passes, as does the nested context state and stale-close case.

## Checks

- Host-backed synthetic Chromium: `rail-place-toggle.spec.ts` and `rail-place-creation-race.spec.ts`, `--repeat-each 5`, two workers, 4× CPU throttling, up to 60 ms reply jitter and 2× timeout budget: **30 passed**. The ordinary phone toggle test starts from a mounted workspace and then uses the finished conversation's URL so setup navigation cannot dismiss the drawer. The separate race spec deliberately does not wait for the creation render.
- Vitest: 29 passed across `App.test.tsx`, `placeNavigation.test.tsx`, `settingsRoute.test.ts`, and `BrowserDocument.test.tsx`.
- Web typecheck and Biome on changed web files passed.

## Independent review

GPT-6 Astra found the Settings section transition defect in the first revision. Claude Fable 5.2 independently found that a second open before render could be treated as a close. Both findings reproduced in data-router Vitest before the corresponding fixes and passed after them. Neither a live host nor the full release gate was run. Opening Settings itself in the creation race and reloading the still-open overlay during creation were outside this check.

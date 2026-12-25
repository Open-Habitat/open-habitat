# Result: the phone drawer and the server browser panel

## What changed

- `web/src/components/railDrawer.ts` provides a small drawer-dismiss context from `AppShell` (`web/src/components/Navigation.tsx`). Rail rows that open a panel instead of navigating — `BrowserRailRow` and any adaptive `RailPlace` with `onOpen` — close the phone drawer before opening their panel. The account sheet and conversation search keep their existing drawer-back behavior.
- `web/src/app/ViewHost.tsx` adds a same-URL history entry while the server browser covers a phone page, following the account sheet's pattern. Phone Back dismisses the browser panel through `leaveBrowserView`, returning to the page beneath; closing the browser or a natural close removes that entry again. If give-back refuses, the panel stays open and the entry is restored so Back can be tried again.
- `web/tests/server-browser.spec.ts` updated the phone context-page case to expect the drawer to close on opening the browser instead of clicking its close button.

## Proof

- New `web/tests/server-browser-rail-phone.spec.ts` phone case: tapping the browser row in the open drawer closes the drawer and shows the browser; closing the browser returns to the same URL with the original page visible; reopening and pressing browser Back closes the browser and returns to the same page. It failed on unchanged code (`.ah-shell-body` kept `ah-mobile-open` after the press) and passes after the fix.
- `web/src/components/AdaptiveRail.test.tsx` covers that a place with `onOpen` dismisses the drawer while an ordinary link does not.
- `./scripts/test-focused.sh --area web`: static checks, typecheck and 2,934 tests passed.
- Browser checks with `OH_BROWSER_WORKERS=2`: `server-browser-rail-phone.spec.ts` and `server-browser.spec.ts` (22 passed), `lab-adaptive-rail.spec.ts` (13 passed), and the collapsed-rail cases in `browser-editor.spec.ts` and `workspace-editor.spec.ts` passed.
- Screenshots (390 after the press and 1440 panel; Finnish and English) are in `~/.local/state/oh-conductor/shots/phone-browser-behind-drawer/`.

## Review

Focused self-review of the drawer context, the same-URL history cleanup and give-back failure path; no authority, contract or daemon surface changed.

## Limits

- Chromium at a 390 px touch-enabled mobile viewport only; no physical phone, Safari, or live installation was used. The panel's Back path is browser history Back as in the synthetic test.

## Decisions for later review

- **Close the drawer through a shared context, not a browser-only prop.** Choice: `RailDrawerContext` is consumed by `BrowserRailRow` and `AdaptiveRail`'s `onOpen` row, so any later rail row that opens a panel gets the same behavior. Alternative: close only inside the browser row's handler. The shared hook keeps the drawer rule with the rail frame that owns `mobileOpen` and avoids threading another prop from `App`.
- **Use a same-URL history entry for the phone browser panel.** Choice: push a marked history entry on open and remove it on close, matching `useAccountSheet`. Alternative: give the browser a route URL. A route would add navigation state and change Back/Forward on desktop too; the entry keeps the page beneath intact and only applies on phones where the panel covers the page.
- **Keep the account sheet and conversation search as they are.** Choice: they keep the drawer underneath because their own scrims cover it and their existing phone contracts return to the still-open drawer (account menu) or focus the search door (search sheet). They are not side-panel rows.

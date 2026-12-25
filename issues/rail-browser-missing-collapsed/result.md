# Result: the server browser in the collapsed and expanded rail

## What changed

- `web/src/app/App.tsx` no longer suppresses the browser row when the desktop rail is compact. The collapsed rail and the rail beside an open workspace editor now show `ServerBrowserRail` with the other icon places.
- `web/src/components/ServerBrowser.tsx` renders the browser's state as the same `ah-place-dot` mark as the adaptive rail's icon and tile steps when the rail is collapsed, and keeps the state words for full rows and the phone drawer.
- `web/src/components/ServerBrowser.css` no longer resets the button's background and border over the adaptive rail's icon and tile surfaces; the plain-row reset applies only outside those two steps. The collapsed strip hides the state words and positions the state mark inside the square.

## Proof

- New `web/tests/server-browser-rail-phone.spec.ts` cases: the collapsed rail shows the browser button with its icon and its `data-state="ask"` mark; at the icon and tile steps, in light and dark, the browser button has the same computed background and border as the Outputs link and not a transparent background.
- Both cases failed against unchanged production code before the fix (the collapsed row did not exist and the browser background was `rgba(0, 0, 0, 0)` while Outputs was white), and pass after it.
- `./scripts/test-focused.sh --area web`: static checks, typecheck and 2,934 tests passed.
- Browser checks with `OH_BROWSER_WORKERS=2`: `server-browser-rail-phone.spec.ts` and `server-browser.spec.ts` (22 passed), `lab-adaptive-rail.spec.ts` (13 passed), and the collapsed-rail cases in `browser-editor.spec.ts` and `workspace-editor.spec.ts` passed.
- Screenshots (1440 expanded and collapsed, 390 drawer; Finnish and English) are in `~/.local/state/oh-conductor/shots/rail-browser-missing-collapsed/`.

## Review

Focused self-review of the rail condition, the state-dot markup and the scoped CSS reset; no authority, contract or daemon surface changed.

## Limits

- Chromium synthetic lab only; no physical device or live installation was used. The unrelated design round `server-browser-hard-to-find` still waits for the maintainer's choice, so the today's icon, name and place are unchanged.

## Decisions for later review

- **Reuse the existing collapsed row path.** Choice: restore `ServerBrowserRail` in the collapsed rail and give it the existing state dot. Alternative: move the collapsed rail onto the adaptive `RailPlaces` icon step. Reusing the row keeps the existing collapsed-row styling, tooltips and test ids, and avoids changing the phone drawer or designing the next round in advance.
- **State as a dot, not truncated words.** Choice: hide the state words in the collapsed 40 px strip and show the same dot used by the adaptive icon and tile steps. Alternative: keep the state text; it does not fit the square and reads as clipped text. The button's accessible name still carries the full state sentence.
- **Scope the plain-row reset.** Choice: keep `border: 0; background: none` only for rows that are not `.ah-place-icon` or `.ah-place-tile`. Alternative: remove the reset entirely, which would leave a native button border on the collapsed and phone rows. This lets the adaptive surface variables apply unchanged.

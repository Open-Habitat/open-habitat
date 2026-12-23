# Result: a shared conversation's address survives a reload

## What changed

- `internal/uiroutes/pages.json` is the one list of addresses the browser handles. The browser builds its router from it (`web/src/app/pageRoutes.tsx`), and the gateway answers a load of each with the app's shell.
- The router has no catch-all any more. An address missing from the list opens in neither place, so a new page cannot be forgotten on the gateway's side only.
- Signing in from `/shared/<share>` returns there. Only the exact form of a share's address is accepted.
- The offline shell worker covers the shared address too.
- `/operations/…` left the list, because the browser has no such page.

## Proof

- `internal/gateway/page_routes_test.go` and `web/src/app/pageRoutes.test.ts` read the same addresses. The gateway test failed on `/shared/…`, and on the sign-in return, before the fix.
- `web/tests/multiplayer.spec.ts` follows the address signed out, signs in, and reloads before and after joining.

## What a non-member learns

Nothing new. The gateway serves the same static page for every address below `/shared/`, whether or not the share exists. What it names is still decided by the API.

## Limits

An address the app opens by itself but the list lacks now shows the app's error page instead of the front page.

## Decisions for later review

1. **One table instead of two lists and a comparison.** The alternative was to keep both lists and compare them in a test. With one table there is nothing to compare, and the shared test addresses check how each side reads it.

# Result

When a check finds the same state as before, the page says when it checked and that nothing has changed: inside the connection's card, or under the notice when no organisation has been approved. A state that did change shows by itself, and the line goes with the next action.

## Proof

`microsoft-protected.spec.ts` presses the check twice in each trouble state, in Finnish and English at 1280 and 390 px, with an accessibility check. It failed before the fix. The companion and Microsoft are fixtures.

## Decisions for later review

- The line stays until the next action instead of fading, so that it can be read at leisure. The time in it tells an old check from a new one.

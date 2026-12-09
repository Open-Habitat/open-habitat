# Result

Selector and exact-text clicks now scroll first, then wait using the same bounded frame wait that frame clicks already used. The guard checks the original target and measures and hit-tests its current position without scrolling again. Coordinate clicks did not change.

## Verification

The focused `./internal/cli` Go suite passed with `OH_BROWSER_ACTION_CHROME` set. Its native Chrome fixture checks that both selector and text clicks reach the intended control's new centre after a scroll-triggered layout shift. No Playwright files or web code changed; no test-server deployment was performed.

Reviewed the diff directly: this changes the timing of the existing hit test, not the browser control or credential boundary. It does not make the hit test and mouse press atomic.

## Decisions for later review

- Reused the frame path's double animation-frame wait and bounded fallback instead of requiring a frame indefinitely. This preserves click usability for background tabs.

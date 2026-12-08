# Result

`click --text` matches visible labels and accessible names after collapsing Unicode whitespace on both sides. Matching remains case-sensitive, and zero or multiple matches report the count and candidates. No other CLI target matches visible text; CSS selectors and frame URL substrings are unchanged.

`click --x … --y …` sends native pointer input, including to a canvas. Out-of-viewport points are refused before input. Help and the browser skill explain how to convert screenshot pixels to CSS pixels.

## Decisions for later review

- Coordinates are finite nonnegative decimals (fractional pixels allowed), not integer-only or device pixels, to preserve a point after scaling. The viewport excludes scrollbars and starts at `(0, 0)`.
- With `--frame`, input is frame-local and the result's `point` is in tab CSS pixels. Unlike selector clicks, coordinate clicks do not reveal or scroll a frame: moving the frame would make the captured position stale. Existing frame hit-testing refuses a clipped or covered point.
- Normalize Unicode whitespace, not invisible format characters, punctuation, or case. Keep the original label in results and refusals rather than rewriting diagnostics.

## Verification

Focused `internal/cli` checks passed with the opt-in sandboxed Chrome fixture. The native case passed three times on the final code and checked NBSP visible text, accessible names, ambiguity, trusted mouse move/press/release and click on a synthetic canvas, frame translation, and viewport and offscreen-frame refusals. No deployment or installed-host verification was performed.

Routine independent review checked the CLI behavior and tests; no session, browser/host wire contract, daemon state, or authority changes. Fixed the reported quirks-mode viewport error and added regression cases for the bottom edge and a frame below the fold. No follow-up issue was needed.

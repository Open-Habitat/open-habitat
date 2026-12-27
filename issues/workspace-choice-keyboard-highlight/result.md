# Result

A recording from a test installation showed the current workspace in green and the message field ring in blue. The darker row was the Enter target, but measured only 1.04:1 against the popup. It moved between two matches without a visible change to the already chosen workspace, disappeared from view during part of the second query, and was hard to follow when the pointer moved. After the first switch, the pointer shaded an unrelated quick button. The recording did not show raw keystrokes or a delayed change to the workspace title after selection.

The confirmed workspace is still green. A blue ring now shows where the keyboard will act. On unselected list rows it is backed by a neutral fill; on the selected row it sits outside the green treatment. The `#` popup takes over the outer focus ring while the caret and blue edge remain at the message field. The `#` target resets for a new query, keeps its ring in view when scrolled, and only real pointer motion (not a row appearing under the cursor) redirects it. Quick buttons and More rows suppress a resting pointer’s hover tint during keyboard navigation.

The slash-command and `@` file pickers (including their search mode) use a different shared list that already uses a tinted fill and an accent stroke for its active row, not the nearly identical surface shades from `#`. That list was not changed.

## Verification

- Biome, TypeScript, 97 focused unit tests, and all 26 Chromium tests in `new-conversation-plus.spec.ts` and `new-conversation-placeholder.spec.ts` passed.
- Compared before and after pictures at 1440 px and 390 px in light and dark mode: quick buttons, More and `#`, with hover, focus, selection, and focus on the selected row. The focused row's ring is no longer clipped in the scrollable list.
- The 2 px focus ring's contrast against the adjacent page or list surface is at least 5.05:1 in light mode and 9.01:1 in dark mode.

## Changelog

Keyboard workspace selection now clearly distinguishes the current workspace from the next choice in quick buttons and workspace lists, in both light and dark mode.

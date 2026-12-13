# Details no longer moves the timeline

The manual status check lives in the header popover and still runs the same status and history reads. The composer keeps its separate check for actual recovery states, independent of whether Details is open. The in-panel action stays open when activated and uses the existing Explain card.

## Verification

- Four host-backed Chromium cases in `web/tests/details-popover.spec.ts` passed at 1280 and 390 CSS pixels. They compare the timeline viewport, message position, scroll position and composer geometry before and after opening, checking and closing Details, both while following the tail and while scrolled up. They also check the unsent draft, Tab and Enter, mouse/touch activation, Escape, outside dismissal and focus return.
- 24 selected host-backed cases covering manual checks, recovery checks, native history, and header interactions passed. The focused lab case for fresh replies and older history across a recheck also passed.
- TypeScript, 20 navigation unit tests and Biome on changed web files passed.

These are synthetic-host checks, not a live-host, cross-browser or release gate. The runtime UI reference is regenerated at packaging; the checked-in reference snapshots were not refreshed in this change.

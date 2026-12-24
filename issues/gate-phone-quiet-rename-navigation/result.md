# Result

The late symptom was a product defect, and the check now waits for the states it depends on. Both the product fix (`3eae999f8`) and the browser regression (`bacebc7e2`) are already on main.

**Cause.** The router moves to the chosen conversation first and React draws the page afterwards, in a transition that takes seconds under CPU throttling. The shell closed the first drawer when the router moved, but a drawer opened again before the page was drawn was recorded under the *old* rendered location key. When the page finally appeared, the key changed and the drawer closed over the open rename field. In the retained 6x trace this happened about 2.4 s after the row was chosen; it coincided with the resize to 1100 px, which did not cause it. The same mismatch left a drawer open when the person went Back from a page that had not been drawn yet.

**Fix.** `AppShell` in `web/src/components/Navigation.tsx` ties the drawer to the router's committed location key, not the rendered one. Without a data router it keeps using the rendered location.

**Browser check.** `lab-phone-quiet-rename.spec.ts` waits for the chosen route and the closed drawer, reopens it once and finds the conversation by its id. It never reopens the drawer later, and now asserts at every height that the drawer is open and the field visible.

**The check no longer caught the folding loop.** With the guard in `railRegions.tsx` `rowHeight()` removed, the original spec passed (2/2): the loop now occurs at about 972 px, above the spec's fixed 960 px step. The heights are now a sweep from 1100 to 844 in 8 px steps, then 1100 and 924 as before; the loop band is about 12 px (36 px of row difference less 24 px of slack).

## Proof

"Throttled" is CDP CPU rate 6, 2 workers, on a development host.

| Spec | Navigation | CPU | Result |
| --- | --- | --- | --- |
| original | fixed | throttled | 6/6 pass |
| synchronized, old heights | old | throttled | 6/6 fail (drawer closed, field hidden) |
| synchronized, old heights | fixed | throttled | 6/6 pass |
| final | fixed | normal | 3/3 pass |
| final | fixed | throttled | 6/6 pass |
| final | old | throttled | 2/2 fail (drawer closed) |
| final, folding guard removed | fixed | normal | 2/2 fail on the React error |

`AppShellDrawer.test.tsx` holds the page unrendered and covers both orders without timing; both cases fail on the old code. The fast web checks passed, as did the lab specs for the phone account sheet, render loop, rail lists and place close, and `shell-accessibility` and `settings-close`.

## Limits

- The gate's own failure, at the rename click, was not reproduced here. A drawer opened before the page was drawn and then closed by it fits that snapshot, but this is an inference. The full gate was not run.
- Chromium only; no physical phone.

## Decisions for later review

- Fixed the product instead of making the check wait for the page to be drawn. The alternative would hide a menu that closes under the person's finger on a slow phone.
- Replaced the hand-picked heights with a sweep. New fixed heights would be quicker, but the next layout change could disable the check unnoticed again.

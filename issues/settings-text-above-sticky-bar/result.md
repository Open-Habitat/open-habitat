# Result

The phone top bar now covers the strip above it on every ordinary page. The bar rests at the page's padding edge, and scrolled content could still paint in that padding. The workspace page already had a cover of its own; that rule moved to the bar itself and the page's copy is gone. The bar's place and size did not change, and pages without that padding do not scroll sideways. A conversation has a floating bar without a background and is left out.

## Proof

`lab-phone-header-content-peeks.spec.ts` scrolls Settings › Server at 390 px and looks at what lies at the top edge. It failed before the fix. Schedules, a page without the padding, is checked for sideways scroll. The workspace and conversation cases in light and dark still pass.

## Limits

- Chromium's phone emulation only; no real phone or Safari.

## Decisions for later review

- The strip is covered instead of moving the bar to the very top. Moving it would be a visible layout change on every phone page.

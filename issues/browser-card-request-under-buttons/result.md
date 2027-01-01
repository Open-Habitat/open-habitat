# Result

The full request wraps on the closed browser card, including a long unbroken word. The actions keep their own space: they sit beside the request where they fit and below it on a phone. No controls or labels changed.

The transcript card introduced in `27abff3a08e3587224670d2eab59205bde7eadae` gave the request the same metadata class as the Changes card. The browser card’s wrapping rule had the same specificity as the shared no-wrap rule, so loading the shared CSS last kept the request on one line. The fix scopes the wrapping rule to the browser card and leaves the shared row alone. Changes is the only other consumer; its metadata is compact by design, and its phone layout and timeline-button test pass.

## Proof

- With the old CSS, both new Chromium cases fail at 750 CSS px: the request’s rendered text overlaps the Take control button.
- With the fix, the tests compare rendered text line boxes against every action button and the card bounds at 390, 750 and 1280 CSS px, in both light and dark. They check the closed request with the widest action labels (English) and a long unbroken reference, the in-control header, and two finished cards (with and without an action). They also check that the buttons can be pressed, that they sit below the text at 390 px and beside it at 1280 px. The existing browser request and newest-card action tests pass.
- Six synthetic lab screenshots and their HTML snapshots were saved under `/var/tmp/agent-keep/browser-card/`. All six screenshots were inspected: the text and both buttons are visible, below at 390 px and beside at 750 and 1280 px.

## Limits

This is host-backed synthetic Chromium evidence, not a live-host or full-suite check. The fast web checks passed lint and type checking, but three unrelated date assertions fail after the year changes. All three reproduce with the browser-card CSS reverted; tracked separately as @web-tests-calendar-year.

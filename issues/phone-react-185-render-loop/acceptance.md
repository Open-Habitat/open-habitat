# React #185 phone acceptance — December 7, 2026

The selected quiet conversation stayed open and visible after a 390 × 844 to
844 × 390 CSS-pixel viewport resize, with no React #185, maximum update-depth
error, or application error page. This passed in WebKit viewport emulation
and Chromium. Chromium also reported the CSS landscape media query; WebKit
reported the new dimensions but did not switch that query. Physical iPhone
Safari remains unverified.

## Build and fixture

- Source: `915dccaa6004ed74f1f2f0320736c07ab01b46e2`, including the existing rail
  fix `4a3191c37` and app error boundary `355e03ebc`. No tracked source edits.
- Standard minified `npm run build --prefix web` (Node 22.23.2, Vite 8.3.0).
  The production fixture-marker check passed. `index-JbQBgDX2.js` SHA-256:
  `3ea6dc5244f3b34335385eefc6ef1d7cfc3f2d38b87e924c62ac2bf244a06d16`.
- Local `test/browser-host` built with Go 1.27.1; binary SHA-256:
  `3653a55a3cc2815e4b7e23f48fd612c3ad747f35aa4b5c9d48328ff5c31bdd59`.
  Used the repo's `scripts/browser-suite-lock.py` and Playwright 1.63.0 with
  one worker. Fake sign-in, eight synthetic workspaces and six quiet rows
  via the existing snapshot helper; selected the second row, a conversation
  backed by the fixture host rather than an invented snapshot-only row.

## Observations

Two cases on each engine: save the rail rename in portrait, close navigation,
then resize; and resize while editing, check the draft is still visible and
unchanged, then save. Both saves returned HTTP 200 on each engine. In both
cases the conversation URL remained unchanged, the conversation frame and
renamed title were in the landscape-sized viewport, and checks after paint
found neither the app error fallback nor the router developer error page.

- **Isolated Linux WebKit:** both resize cases passed with the iPhone 13
  emulation preset and WebKitGTK MiniBrowser 26.6 (Playwright revision 2359)
  under Xvfb on Ubuntu 24.04 x86-64. Headless WPE could not open a page in
  this setup. GTK used Ubuntu libraries extracted to scratch and a scratch
  launcher that preserved the private library path; no system packages or
  configuration changed. `innerWidth`/`innerHeight` were 844 × 390, but
  `matchMedia('(orientation: landscape)')` remained false. This establishes
  resizing at landscape dimensions, not a WebKit orientation-state change.
  The page logged audio-device startup rejections and a local active-device
  fetch access-control error before resizing; those were also present after
  resizing and excluded by exact message patterns from the resize checks.
  The unchanged portrait-height regression's all-page-error assertion failed
  on that noise, not on #185. WebKit also logged an unsupported
  `interactive-widget` viewport key and HTTP 401/404 resource messages.
- **Chromium fallback/cross-check:** headless Google Chrome 158.0.8127.107,
  Pixel 5 mobile emulation with the same viewport sizes. Both resize cases
  and the existing `lab-phone-quiet-rename.spec.ts` height/folding regression
  passed (3 tests). The landscape media query flipped to true. The resize
  cases logged HTTP 401/404 resource messages, but no uncaught page errors.
- **Physical iPhone Safari:** not run. The viewport checks do not exercise
  physical rotation, Safari chrome or the iOS keyboard. No personal account
  or device was used, and nothing was deployed or pushed.

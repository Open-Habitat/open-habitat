# Mobile rail acceptance — December 7, 2026

**Passed in Chromium mobile emulation.** With 40 synthetic workspaces and 41
conversations (6 waiting, 5 running, 30 quiet), both lists remained reachable
through one shared scroller in portrait and landscape. The `Sinun vuorosi`
(Your turn) heading was unobscured at the top and after scrolling back; the old
edge chips did not appear. `Työtilat` (Workspaces) was also unobscured once
scrolled into view. Heading checks combined scroll-region bounds with browser
hit-testing, not just DOM visibility.

## Build and setup

- Fresh production `web/dist` and Go browser lab host built from
  `915dccaa6004ed74f1f2f0320736c07ab01b46e2`. The rail fix is `521ea7a01`.
  Entry assets: `index-JbQBgDX2.js` and `index-C2PX_WYj.css`.
- Playwright 1.63.0, headless Chromium 153.0.8010.12 (revision 1243), Finnish
  locale, touch-enabled mobile contexts, reduced motion. Sizes below are CSS
  pixels. Tests used `scripts/test-focused.sh --area browser` so they shared
  the repository's host-wide browser lock.
- Loopback synthetic lab only: fake sign-in and the existing `rail-worlds.ts`
  snapshot rewrite. No personal account, data or device was used.

## Crowded-list observations

| Viewport | Layout | Shared scroll area height | Scroll offset after swipe | Offset at last workspace |
| --- | --- | ---: | ---: | ---: |
| 390 × 844 portrait | Phone drawer | 554 | 441 | 2732 |
| 390 × 640 portrait | Phone drawer | 350 | 274 | 2936 |
| 640 × 390 landscape | Phone drawer | 100 | 65 | 3186 |
| 844 × 390 landscape | Short-window desktop rail | 245 | 183 | 2527 |

- A dispatched touch swipe moved the shared region at every size. Neither
  inner list had its own scroll range. In the drawer, Quiet folded by default;
  tapping it revealed all 41 conversation rows. At 844 × 390 it started open.
- Reached the last quiet conversation and the last workspace. Filtering for
  `tyotila-39` reduced the workspace list to one row; clearing the filter
  restored all 40. Tapping the first conversation opened it and marked its
  rail row selected; in the phone layout, the drawer closed and could reopen.
- At 640 × 390 the drawer showed the heading but no full conversation row
  before scrolling. Scroll inside the lists to reach the rows, or return to
  portrait for more room. At 844 × 390 the layout switches to the desktop
  rail; its short-window layout still lets both lists scroll together.

## Evidence and limits

The existing `lab-phone-rail-lists.spec.ts` passed (1 case), including selected
workspace reveal. All 6 cases in `lab-rail-scroll-region.spec.ts` passed. A
scratch acceptance spec passed all 4 viewport cases above. The initial
synthetic gesture command did not move the scroller; explicit touch
start/move/end events did. The scratch check used direct scroll positioning
for exact row and heading hit-tests and wheel input to return to the top, so
this is not an end-to-end swipe-only test. The scratch spec and captures were
not added to git.

Landscape was tested in fresh emulated viewports, not by rotating a physical
phone with the drawer open. Mobile browser chrome, safe-area insets, the
on-screen keyboard and Safari were not verified. No full gate, product edits,
deployment or push.

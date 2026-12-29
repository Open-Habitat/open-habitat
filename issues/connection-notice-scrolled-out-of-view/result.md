# Result: the connection notice stays inside the frame

## Cause

The notice was not pushed by the rail or covered by it. The whole authenticated
frame had scrolled down 23 px, so the title of the notice at the top of the
frame moved from y = 11 to y = -12 (the same 42.6 % visible in Finnish and
English, because the clipping was vertical).

`.ah-app-shell:has(.ah-rail)` was `overflow: hidden` over a 900 px viewport with
a scroll height of 1102 px. The extra height came from absolutely positioned
`.ah-visually-hidden` spans inside `main`: `main` has `overflow: auto` but is
not a positioned ancestor, so those spans escape into the fixed shell's
scrollable overflow. A hidden box is still a scroll container.

At the failing line the notice was in the reconnecting/connecting state. The
journal's own reconnect attempt was pending, so the retry control was pending
and disabled while Playwright waited for it to become enabled. During that wait
Playwright's click retry loop cycles forced `scrollIntoView` alignments; when
the control became enabled on a forced `{ block: "start" }` attempt (about
8.5 s later under load), the browser scrolled the shell by 23 px to put the
control at its 3 px scroll-margin. On the usual first attempt
`scrollIntoViewIfNeeded` did nothing, so the failure depended on the timing of
the automatic reconnect attempt. The recent Rail/Palvelin changes did not cause
this; the same state existed before them.

## Fix

`web/src/components/components.css`: `.ah-app-shell:has(.ah-rail)` now uses
`overflow: clip` instead of `overflow: hidden`, matching the existing
`.ah-rail-regions` rule. The fixed frame is clipped but is not a scroll
container, so `scrollIntoView` cannot move the notice or the page controls out
of it.

## Regression

New `web/tests/lab-connection-notice-viewport.spec.ts` covers all six shipped
interface languages (`fi-FI`, `en-US`, `en-GB`, `ja`, `zh-CN`, `zh-TW`) at
760, 800, 801, 900 and 1024 px. With the notice showing, it scrolls the retry
control to the start of its container, then requires the whole banner, title,
text and retry control to be fully in the viewport. At 760 and 800 px it also
opens the phone drawer and checks the drawer begins below the warning. Without
the CSS fix the test fails at the first width (banner ratio 0.4767); with the
fix all six cases pass.

The original `lab-rail-head` 900 px case also passed 12 of 12 repeats under
`OH_CPU_THROTTLE=6` with two workers; before the fix the same setup reproduced
the scroll in 2 of 10 and 1 of 10 repeats with the same 23 px offset.

Before/after pictures at device scale 2 (`rail-notice/before-900-*.png` and
`rail-notice/after-900-*.png`) were captured in the conductor's
`rail-notice` evidence directory.

## Checks

- `scripts/test-web-fast.sh`: Biome, TypeScript and 3,209 unit/component tests
  passed.
- Focused lab browser run of `lab-rail-head.spec.ts` and
  `lab-connection-notice-viewport.spec.ts`: 19 passed.
- Repeat detector on `lab-rail-head.spec.ts` 900 px under CPU throttle 6:
  12 passed.

## Related

A separate observation made while building the language matrix is filed as
`@lazy-language-bundle-check-newer`: in ja/zh-CN/zh-TW, a failed snapshot
during an outage showed the server-updated notice instead of the connection
notice. Not fixed here.

## Changelog

- The connection notice stays fully visible when page controls are scrolled
  into view.

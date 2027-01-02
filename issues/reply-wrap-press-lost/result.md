# Result

The reply test now scrolls up with the wheel and waits for **Jump to latest** before it checks the Wrap buttons. Playwright's scroll-into-view puts individual blocks on screen but does not tell Habitat that the reader has left the latest reply. The test was using those two positions as if they were the same. The change leaves the single-click assertions, per-block wrap state and overflow checks intact; it does not change the product or the Markdown editor preview test.

## What the recording showed

The fourth button was visible, enabled and stable when Playwright selected its click point. The feed then moved from scrollTop 375 to 887, its following position, during that click action. The pointer was over a different block's Copy button in the next frame. The before/after transcript snapshots had the same content, the same Wrap button ID and the same unwrapped code; only focus passed to that button, which stayed unpressed. That is evidence of a moving viewport, not evidence that the reply was still loading or that the button remounted. The trace has no individual DOM pointer events or state transitions between these snapshots: it cannot establish whether the jump preceded pointer-up or whether an unobserved double activation occurred.

An instrumented run of the candidate confirmed that, with the old setup, the following handler scrolled at click capture before Wrap's pressed state changed, even on successful clicks. With the wheel setup, the fourth button kept the same feed offset through pointer-down, pointer-up and click, and its pressed state changed once with no return-to-tail write during the click. This confirms the setup removed that movement; it does not identify the exact event that consumed the original press.

The press-to-follow path was already present before `072fb4b1f`. The candidate changes expiry of a reader's wheel, touch, scroll-key or scrollbar gesture; the recorded path used programmatic scrolling and button clicks, not those gestures. There is no evidence that tonight's reading-position change caused the lost press.

## Verification

Focused Chromium, two workers, `OH_CPU_THROTTLE=4`, `OH_REPLY_DELAY_MS=250`, `OH_REPLY_SEED=wrap-investigation`, timeout scale 4:

| Source | Unchanged desktop reply check |
| --- | ---: |
| `2084416a2` (before the candidate) | 8 passed |
| `072fb4b1f` (candidate) | 8 passed |
| `09ec98416` (all three reading-position changes) | 10 passed |

On the changed test, all 12 executions passed (desktop and phone, reply and editor preview, three repeats each). The instrumented candidate completed four runs with repeated presses on the two neighboring blocks, and one with the new wheel setup. The isolated comparisons did not reproduce the original lost press. They are not a full-suite or live-browser release gate.

`./scripts/test-focused.sh --area web` passed (365 test files, 3,300 tests) with checkout-local dependencies.

## Follow-up: no evidence that the three scrolling fixes lose presses

The exact viewport jump from the first gate, `375 → 887`, also occurred before the fixes in a **successful** press. The same fourth Wrap node received pointer-down, focus, pointer-up and click at 375. At click capture the scroll moved to 887, then that node became pressed, then the pointer left it. The post-fix desktop trace had the same order (`669 → 717`); both phone traces showed `735 → 796` in the same order. All 12 instrumented repetitions passed (6 on each revision, CPU 2×, seed `wrap-instrumented`). The jump did not consume these presses.

The press-to-follow path is older than the scrolling fixes (`93220e2ae`), and the three fixes did not change it. With the original spec, `scrollIntoViewIfNeeded()` can move the viewport away from latest without a reader gesture; the conversation is still following. Pointer-down temporarily suspends following. When the click arrives for Wrap, the event already has its target when the document capture listener restores following and writes the tail scroll position. React Aria then activates Wrap. Releasing on a different target takes a different path: it can restore following on pointer-up, without activating Wrap. The original gate trace did not record the pointer-up/click targets, so it cannot distinguish the paths or establish the exact sequence of the rare failed press.

The gesture timer is a different path: it starts on wheel, touch movement, scroll keys or the scrollbar, not programmatic scroll-into-view or a Wrap press. It can catch up a follow skipped during the gesture only if the view is still following. Before the fixes, the scroll handler stopped recognizing the gesture at 600 ms by wall clock, and catch-up ran at 650 ms. After them, recognition survives until two animation-frame callbacks after the 600 ms timer; a clamp upwards to the end does not consume an upward gesture, and moving down to latest ends it. A reader scroll that has already been recognized clears following; neither expiry can then put that reader back at the tail.

I ran the same seven focused `useReadingPosition` checks with the pre-fix and post-fix implementations. On `2084416a2` the two deliberately late scroll cases (with and without an intervening clamp) returned to the tail instead of holding the reader's offset. All seven passed on `09ec98416`, including the checks for click, cancellation, release outside and explicit return to latest. That is a deterministic check of the gesture distinction, not a reconstruction of the lost Wrap press. A separate probe also let a resize skip following during an upward gesture, delivered the reader's scroll and held a press through expiry. Neither implementation moved the now-reader-owned viewport, despite the pending catch-up.

### Original browser check, unchanged

Chromium, one worker, desktop and 390 px phone layouts, `OH_REPLY_DELAY_MS=250`, default test and assertion deadlines, no retries. Each row used the same jitter seed before and after. The test file is identical in `2084416a2` (parent of `072fb4b1f`) and `09ec98416` (after all three); the latter has the same scrolling hook as the v0.8.0 tag.

| CPU throttle | Repeats per layout and revision | Before | After |
| --- | ---: | ---: | ---: |
| 2×, `wrap-comparison` | 5 | 7/10 | 9/10 |
| 4×, `wrap-comparison` | 3 | 6/6 | 5/6 |
| 2×, `wrap-second-stream` | 5 | 10/10 | 10/10 |

Two runs stopped before sending the prompt (one on each revision). Three reached the original 30 s case deadline during later assertions. Their failure snapshots already showed the requested Wrap, Unwrap or Expand action had taken effect. None of these five failures reproduced the gate's unpressed Wrap button. No timeout or assertion was changed to obtain these counts.

### Direct presses with no programmatic scroll

On both revisions, a mouse click at latest and a real touchscreen tap at latest activated the already visible Wrap. After a short wheel scroll (48 px) or finger swipe (36–45 px), the press still activated Wrap and the viewport stayed where the gesture left it, including after Wrap changed the block's height. Traced presses went down 463–559 ms after the last gesture event and up 779–791 ms after it, crossing both versions' expiry windows. There were no feed scroll writes in those traces after the gesture. All 24 direct cases passed: three per revision, layout and starting position, CPU 3×, 0–250 ms jitter, seed `wrap-instrumented`.

### Disposition

Keep the reader-wheel setup and the original single-click Wrap assertions. As a sensitivity check, a disposable copy intercepted the fourth block's click without intercepting the wheel: in both layouts the revised test failed on the original `aria-pressed` assertion (`false` instead of `true`). It still detects a missed activation while reading, but it does not exercise the programmatic scroll and return-to-follow path that moved the viewport in the original spec. No product code changed. The original gate failure was not reproduced, so this is not proof that the failure was impossible outside the test.

On the working checkout, three repeats of `code-block-wrap.spec.ts` (reply and editor preview) and `tall-reply-scroll.spec.ts` (settled and at turn end) passed: 18/18 with CPU 2× and 0–60 ms reply jitter. The lab's short wheel and touch scroll cases passed 6/6 at CPU 4× and the same jitter range. `scripts/test-web-fast.sh` passed (365 files, 3,300 tests; two web workers). No whole browser suite or live installation was used.

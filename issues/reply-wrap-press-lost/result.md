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

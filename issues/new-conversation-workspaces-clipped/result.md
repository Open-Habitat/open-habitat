# Keep workspace choices in view

In the synthetic lab, six goals and eight workspaces reproduced the report at exactly 1200 × 700 CSS px of conversation area: the workspace controls had 58 px of hidden scroll content. The controls now keep their height and the start page scrolls above them, with a fade only while there is more below. At that size the second row of goals is readable and all five quick choices and *Others …* are above the message field.

The compact workspace heading fits on one line. When height is tighter still, the selected workspace stays named and *Others …* gives the number of alternatives. Its picker remains above the on-screen keyboard. When the start page has too little space, its existing folded line offers the goals without moving the message field.

## Verification

- Synthetic light/dark captures cover one, three and eight workspaces at 1280 × 640, 1280 × 800, 1440 × 900, 900 × 700 and 390 × 844, plus the exact 1200 × 700 conversation area, 200% text and a long name in Japanese.
- The focused Chromium lab passed 23 cases including first-send layout, the folded line, Explain mode in Finnish and English, the workspace-choice matrix and the simulated phone keyboard. The eight-workspace matrix and scroll/fade case also passed in WebKit. A physical phone keyboard was not tested.
- Three repeats of the draft first-send, short-window and eight-workspace cases passed (18 cases total) with 4× CPU throttling and up to 250 ms reply jitter, without extending test timeouts.
- The ordinary focused browser run passed 49 cases covering quick-choice first read, workspace changes, first-send recovery and the phone keyboard. The 31 directly affected cases passed again after the layout revision.
- An intermittent shift on the already-open first-send path also appeared on the baseline and is recorded separately as @opened-empty-first-send-layout-shift. Its assertions were not changed.
- `test-web-fast.sh` passed with 3251 tests before the final picker positioning tweak. The subsequent completed rerun passed static checks and 3250 tests; the editor preview failed with the already reported symptom in @editor-preview-unit-check-under-load. A serial retry reached its command limit without a verdict. Neither unrelated test was changed.

## Changelog

- Workspace buttons stay in view when starting a conversation. On short screens, *Others …* keeps the remaining workspaces within reach.

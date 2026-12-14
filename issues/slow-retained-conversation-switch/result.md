# Retained rail switch verification

A retained transcript no longer shares the first commit with the new rail selection, title and composer. The selected view presents its shell first, then schedules the transcript after a browser frame. Only presentation waits: history reads, ownership checks and the draft stay with the selected conversation throughout. Reading-position and search positioning wait for rows they can position. Browser CPU samples also showed time in date formatting and layout/scroll reads; the transcript now shares its message-time formatters instead of making two per saved timestamp.

## Timing

Synthetic Go lab, production bundle, headless Chromium at 1440 × 900. Switched back and forth in the rail between a retained browser-owned conversation populated with the conductor fixture (50 tool-heavy turns) and a retained read-only conversation with 1,200 turns and five tool pairs per turn. The browser only opens the latest history window, not the whole session. Compared with `9ccbdba27` on the same host. Three switches per target and CPU setting, medians in milliseconds:

| Target | CPU | Rail and title, before → after | Editable composer, before → after | Last reply in DOM, before → after |
| --- | --- | ---: | ---: | ---: |
| Writable | 1× | 1136 → 163 | 1136 → 163 | 1136 → 986 |
| Read-only | 1× | 405 → 195 | — | 405 → 560 |
| Writable | 4× slowdown | 5608 → 788 | 5608 → 788 | 5608 → 5894 |
| Read-only | 4× slowdown | 4441 → 1908 | — | 4441 → 3722 |

From the capture-phase click to the first animation frame observing each result; rail and title were in the same frame in all samples. This is a DOM measurement, not a pixel measurement. Event queue time before capture is excluded (32–399 ms before, 41–782 ms after). These runs establish earlier selection feedback and an earlier editable composer, not a general transcript speedup: the read-only tail was later at normal speed and the writable tail still took several seconds at 4×. Mounting and laying out a large transcript can still occupy the main thread. The measurements do not identify the cause of any live incident or cover a real client or account.

To reproduce, set `OH_SWITCH_PROFILE` to a disposable directory and select `lab-retained-switch.spec.ts` with `scripts/browser-focused.py`. The timing run is opt-in. One profiled Chromium page crashed before collecting a trial; a rerun completed and supplied the after samples above.

## Regression checks

- The lab regression runs without profiling. During the editable opening frame it edits the destination draft and immediately returns to the other chat. It checks both drafts, no previous transcript at opening, restored row/offset, focus and caret through the later mount, and the actual outgoing send path and message.
- Four lab composer focus cases and 23 focused Chromium cases passed, covering draft isolation and cold focus, desktop and phone reading position, new-since-away, search positioning, and conversation timestamps.
- The focused web gate passed: Biome, TypeScript and 2,631 unit/component tests. The reading-position tests now wait for the rows rather than assuming they are in the first commit. No full repository gate was run.

## Replay

In the private desktop replay (2560 × 1600 recorded pixels; application version not visible), the reader was partway through an older reply while an agent was working. The unread-below control was visible, so the view was not following the latest reply. At 16.2 s the reader clicked an inline file link in that reply. The Markdown preview opened on the right, with the same reply still visible in the narrower conversation. The reader scrolled the preview, not the conversation. At 26.8 s they clicked the preview pane’s close button. By 27.1 s the wide conversation showed a newer part of the timeline instead of the linked reply; the unread-below control was still visible.

Private replay frame arguments (`<replay>` stands for the private source):

```text
frame <replay> 14.8 --crop 1840 1280 710 185
frame <replay> 16.2 --crop 1840 1280 710 185
frame <replay> 17 --crop 1840 1280 710 185
frame <replay> 26.814166 --crop 208 224 2352 110
frame <replay> 27.1 --crop 1840 1280 710 185
```

## Cause and fix

Opening the split reflows the earlier replies. The split could treat its first resize after initial history positioning as setup and discard the reading place it had already recorded. Its fallback could also pick the whole timeline rather than a message, and the opened-file highlight arrived too late to identify the link for the first reflow. The desktop regression moved the linked reply by about 788 CSS pixels before the fix.

The split now captures the exact clicked link at its old width, uses an actual visible message row as a fallback, and waits for resize restoration before recording scroll events from the new width. The conversation still chooses its own opening place, new-since-away divider and whether to follow the latest reply.

## Verification

Focused web checks passed (lint, type checking and 2,668 tests). The new Chromium spec passed all four cases on each of three runs (1440 and 390 CSS pixels, reading an older reply and following the latest). The conversation, return/unread, side-panel and editor specs passed 170 cases; two native code-server cases were skipped because no native code-server was selected. Pilot verification is still pending.

## Decisions for later review

- Preserve the clicked link's vertical position when a reply wraps differently, rather than pinning the top of a long reply and letting the visible link drift. On a phone the preview covers the conversation, so the browser check measures the reading place when the conversation returns.
- Keep the fix in the split’s layout observer. The shared reading-position and unread logic did not change; focused self-review and browser checks were used instead of external review.

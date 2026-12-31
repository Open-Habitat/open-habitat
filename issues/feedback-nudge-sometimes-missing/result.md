# Missing feedback reminder: diagnosis and repair

## What failed

This was a product bug, not an expired reminder. In a Chromium lab run of the existing journey (Playwright 1.63, six workers, 59 passes and one failure), a temporary probe recorded window listener entry/return, `defaultPrevented`, the feedback effect's setup/cleanup, and the panel's mount/unmount. The probe did not force a render or delay input. The following is the failing Finnish press; listener numbers identify instances in this trace.

| At the press, in order | What happened |
| --- | --- |
| Before `pointerdown` | The feedback field held focus, its draft had 26 characters after trimming, and the panel's window effect was installed. |
| `pointerdown` on the message field | Listener #1 (`windowUse`) returned without preventing the press. Before #5 ran, the feedback effect cleaned up and installed new listeners with the same filled draft. The panel did not unmount or remount. |
| Remaining `pointerdown` listeners | #5 (audio unlock), #7 (ordinary explanations), #9 (active-device input), #12 (agent-show input), #13 (recap presence), #14 (Explain Mode) and #19 (Playwright hit-target interceptor) ran in order. None blocked it. Explain Mode reset its gesture and yielded because general feedback was open. No feedback `pointerdown` listener ran. |
| `mousedown` | #16 (Explain Mode), #19 (hit-target interceptor), #38 (the new feedback listener). Both guards had no blocked gesture; the event remained unprevented. |
| `focusin` | Focus moved to the message field; #6 (ordinary explanations), #18 (Explain Mode), #36 (feedback) ran in order. Explain Mode yielded; feedback kept the filled draft open. |
| Release and click | `pointerup`: #15, #19, #38. `mouseup`: #16, #19, #38. `click`: #8 (existing click listener), #17 (Explain Mode), #19, #39 (feedback). Neither Explain Mode nor feedback had marked the press for blocking. No reminder appeared. |

A native dispatch takes its listener list when it reaches the window. Removing the old listener skips it; adding a new one does not put it in that dispatch's list. A passing press, by contrast, reached the feedback `pointerdown` listener, which prevented it and requested the reminder; the feedback field kept focus. The trace locates the re-registration within dispatch, but does not attribute the React update to a particular state setter. The older report (@lab-feedback-nudge-observation-window) describes a separate observation race that does not account for this focus change.

## Repair

`GeneralFeedback` now registers its capture handlers in a layout effect for the lifetime of the mounted panel. An effect event supplies the latest committed draft, props and callbacks without replacing listeners. Explain Mode's own guards, the reminder lifetime and the test's pre-armed visibility assertion are unchanged. The journey also checks that the note still has focus after the outside press.

## Verification

- 100/100 passes of the general-feedback journey with the lockfile's Playwright 1.65 / Chromium 158, six workers and no retries: 50 Finnish and 50 English. The test checks reminder visibility, retained focus and text, closing an empty note, and the general (not part-specific) GitHub issue link.
- 35/35 neighboring cases with six workers: the other follow-card cases, Explain Mode, the phone account sheet and the account sidebar. These cover the shared panel outside Explain Mode as well.
- `scripts/test-web-fast.sh` passed after a lockfile install: generated UI reference, lint, type check and 3,252 unit/component tests.
- The standalone product patch and the companion test and generated UI reference apply cleanly to `957f6e5cc` (checked against that tree's index).

Browser results are from the host-backed synthetic lab, not a live installation or full release gate.

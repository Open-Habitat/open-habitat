# Keep the sent message in place when the work strip closes

## Investigation

A live direct reply has a work strip above its text. A saved reply without work has no summary there. The saved reply gets a wider gap after the sent message, but that gap does not replace the full height of the live strip and its grid gap. A following view moves the earlier text down by the net loss, without any resize of the reading area.

## Proof so far

Before the fix, the extended browser check failed at both 1440 × 900 and 390 × 844. In each trace the work strip was 24 px tall, the transcript lost 16 px, and the sent bubble fell 16 px with the offer absent and the reading area unchanged. On the scrollable transcript it fell once when the strip disappeared and again when the existing short rebuild hold expired. Type checking and 50 reading-position and turn component tests passed after rebasing.

## Decisions for later review

- Keep the measured loss in the space before the reply, where it occurred. Adding it at the end of the transcript, as with the waiting offer below the text, would keep the sent bubble still but move the reply up. Keep release and positioning in the existing reading-position code rather than having the work strip write a scroll offset.
- Do not reserve a place in advance. Measure only a rendered strip at the end of a turn, and let the next send, later content or the reader's own navigation release the space.

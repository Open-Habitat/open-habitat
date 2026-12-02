# Closing the file browser no longer jumps the conversation to the bottom

## Cause

The jump came from a panel that covers the conversation, not from one that
sits beside it. The file browser's full-window state ("hide conversation"),
the terminal on a phone and a maximized terminal all take the conversation
out of layout with `display: none`. `useKeepReadingPlace` in
`web/src/components/EditorSplit.tsx`, which keeps the reader's line when the
column's width changes, kept measuring the stream while it had no box: a
stream without a box measures 0 everywhere, so it was recorded as "at the
bottom". When the conversation came back its width had changed from 0, and
the hook scrolled it to the end. That scroll then looked to the conversation
like the reader returning to the end, so it also resumed following and
dropped the saved reading place.

A plain open and close beside the conversation on a desktop did not jump,
before or after.

## What changed

The hook neither records nor restores while the stream is out of layout, and
when the stream is laid out again it puts the place back whatever the width:
the reader's row at its height, or the end for a conversation that was at
its end. The hook sits on every conversation route and watches the stream
itself, so the same change covers the terminal and the view, file and guide
panels, which hide the conversation through an ancestor.

## Tests run

All under umask 077.

- New `web/tests/side-panel-reading-place.spec.ts`, desktop (1440) and phone
  (390): a reader scrolled up keeps the same row, and a following
  conversation still follows, through the file browser beside the
  conversation, over it and back, closed while it covers the conversation,
  and the terminal over the conversation (maximized on desktop, as opened on
  a phone). Each journey runs twice, and a later layout change checks that
  the view is still a reader's view or still following. 16/16 passed, and
  48/48 with `--repeat-each 3` (3 workers). Without the fix the six
  reader cases that hide the conversation fail by landing at the last rows.
- `web/src/components/EditorSplit.test.tsx` gained the hidden-stream case
  (reader's row and end both restored at an unchanged width).
- `./scripts/test-focused.sh --area browser --spec conversation-return.spec.ts
  --spec workspace-editor.spec.ts --spec browser-editor.spec.ts
  --spec lab-conversation-scroll.spec.ts --spec lab-open-at-end.spec.ts`:
  55 passed, 2 skipped (the native-editor cases that need a real editor).
- `./scripts/test-web-fast.sh`: passed.

## Live check

Not checked on an installation.

1. Open a long conversation and scroll up to some message.
2. Open the file browser from the top bar, press the full-window control so
   the conversation is hidden, then return side by side or close the file
   browser. The same message is where it was.
3. On a phone, do the same with the file browser and with the terminal
   (open it, return with ‹).
4. Repeat without scrolling up: the conversation is at its end afterwards,
   and a new reply stays in view.

## Decisions for later review

- The browser spec covers the file browser and the terminal. The view, file
  and guide panels and the server browser are covered by the shared hook and
  its unit test, not by a browser journey of their own: each needs its own
  fixture (an offered view, a goal, a browser host), and they reach the same
  code through the same hidden stream. Alternative: one journey per panel.
- The fix is in the layout hook, not in the conversation's own scroll
  handling. The conversation's handlers were not what moved the view; they
  only followed the scroll the hook made. Alternative considered: also make
  the conversation ignore scroll events while it has no box. No such event
  was seen in the browser, so nothing was added for it.
- The spec proves "still following" with a shorter window, not by sending a
  message, because the long synthetic history it reads is not a conversation
  one can write to.

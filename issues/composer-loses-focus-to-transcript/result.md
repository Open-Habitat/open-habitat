# Keep desktop focus with the conversation editor

Pointer Send returns focus to the editor during local submission, before any
network reply. A primary mouse press on bare transcript background leaves the
active editor and its caret alone. Text selection, controls, scrollbars and
native Space/Shift+Space scrolling when the transcript has focus are not
intercepted.

When answering the last question closes the panel, desktop focus returns to
the editor unless it has already moved elsewhere. Explicit dismissal still
returns to the opener. Phones keep the old return target and do not have their
keyboard opened by this change.

## Proof

- Browser coverage sends by pointer, types `a b` immediately, inserts words at
  the middle of a draft after a gutter press, selects and copies transcript
  text, and uses the keyboard to enter and scroll the transcript. A refusal
  keeps the draft, and a held reply after navigation does not move focus.
- The last-question tests cover desktop, phone and focus already moved out of
  the panel.
- The 12 focused browser cases passed three repeats each at 2× CPU throttling
  and 0–100 ms reply jitter. `scripts/test-web-fast.sh` passed 3,212 tests.

## Changelog

- On desktop, keep writing after clicking Send or a blank transcript margin.
  When the last answer closes Questions, focus returns to the message field.

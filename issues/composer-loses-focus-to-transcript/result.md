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

## Empty places inside the transcript

A probe on the long synthetic transcript at 390x844, 900x720, 1280x720 and
1920x1080 with real mouse presses showed that only a press whose target was the
scroller itself kept the editor. Child targets took focus to the transcript:
the space left of the person's right-aligned bubble (`li[data-kind="user"]`),
the gap between rows (`ol.ah-feed`), the hairline of a day divider
(`div.ah-day-separator`), and the rail beside a short reply at the narrow
widths (`div.ah-turn-reply`). The wide beside-reply points outside the centred
column already targeted the scroller. Below the last message also targeted the
scroller; text, day text and message-card padding moved focus to the transcript
as before.

The stream press now asks what is under the pointer instead of naming classes.
It ignores a point over a control, link, media, code, a focusable element or a
card with its own visible surface, and it checks the caret text rectangle for
text. A point with none of those still lets a drag select text; when the press
releases without a selection, focus and caret return to the editor. Text
presses, single, double, triple, drag selection and selection dragged from an
empty place over text keep their transcript behaviour. Scrollbars, touch and
pen are untouched.

## Proof

- Browser coverage sends by pointer, types `a b` immediately, inserts words at
  the middle of a draft after a gutter press, selects and copies transcript
  text, and uses the keyboard to enter and scroll the transcript. A refusal
  keeps the draft, and a held reply after navigation does not move focus.
- The last-question tests cover desktop, phone and focus already moved out of
  the panel.
- The new browser cases press empty inner places at 390, 900, 1280 and 1920 px
  with real mouse moves, checking the target is a child and typing at the
  saved caret. They also cover single, double, triple and empty-start drag
  selection; card padding, copy control, code block and link presses; and pen
  and touch presses staying outside the editor.
- The 4 focused `@composer-focus` browser cases passed at ordinary speed
  (51.5s). The same cases passed 3 repeats each (12 tests) at 4× CPU
  throttling, 0–250 ms reply jitter (`OH_REPLY_SEED=composer-empty-2`) and one
  worker. `scripts/test-web-fast.sh` passed 3,222 tests.
- The headed synthetic lab walkthrough checked pointer Send and immediate
  typing, the margin/caret, drag selection and copy, keyboard transcript
  scrolling, refusal, switching conversations during a held reply, and the
  last question closing back to the editor.

## Changelog

- On desktop, keep writing after clicking Send or any empty place in the
  transcript. When the last answer closes Questions, focus returns to the
  message field.

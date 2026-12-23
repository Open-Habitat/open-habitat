# Where the movement comes from

Nothing was changed. Frame captures of quick answers in a reopened conversation show two movements, and both follow from the agreed layout:

- **Up.** A reopened conversation is aligned to the message field, so the work row and then the answer push the message up as they appear. A conversation started in the same view grows downwards instead and does not move until it fills the view.
- **Down, 45 px on the desktop and 49 px on a phone.** When other conversations wait for the person, a row that offers to go to them opens above the message field for the time the agent works. It goes when the turn ends, the space above the field grows back, and the whole conversation moves down. The field itself keeps its height. Without other waiting conversations there is no movement down.

The row belongs to an agreed design, and an earlier fix gave its space already at the send so that the message does not move twice at the start.

## Proof

Synthetic lab in Chromium, short and long reopened conversations at 1440 and 390 px, two sends each, position recorded on every frame. The message moved from 430 to 475 px (desktop) and from 230 to 279 px (phone) in the frame where the row went. The same runs without a waiting conversation had no downward movement.

## Decisions for later review

- Left as it is, because the movement comes from when the row is shown. With quick answers the row is barely readable before it goes. If the movement should go, the recommendation is to open the row only after the agent has worked for a few seconds; keeping its empty space after the turn would cost height for nothing.

# Quick answers and the sent message's place

## Production fix

The answer can still lift the message as it appears. When the waiting-conversation offer goes away at the end of the turn, the reading view takes over only the height that offer just occupied, including its composer gap. The button and its shortcut target go away immediately. The reading view uses its existing following and anchor logic; the change does not add a scroll handler that sets the position.

The space is not prepared before the offer appears, carried to another visit, or left behind by a row that was only reserved or had already disappeared while drafting. An answer that still fits in a top-aligned new conversation needs no space either. Native history can finish arriving after the offer goes away; that is still the same answer. The next send, new content, or reader scroll releases the space.

### Production proof

`web/tests/next-waiting-row.spec.ts` samples each Chromium animation frame through settlement and the native-history handoff. The regression uses the same answer before and after the patch, with a work summary so the offer is the only row that disappears.

| Viewport | Sent bubble falls without the fix | With the fix | The reading area still grows by |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 45 px | 0 px | 45 px |
| 390 × 844 | 48.6 px | 0 px | 49 px |

- The last line of a six-second answer and a 42-paragraph answer stayed put through the offer's removal at both sizes. With nobody waiting, the reading area did not grow and no space was added for an offer.
- An older bubble stayed fixed while reading above a running turn and while the queued follow-up was delivered. The wheel and a fresh visit each cleared the temporary space. Growing and shrinking the draft, and shrinking and restoring the focused phone viewport, returned the text to its initial position when the original layout returned.
- The independent diff review found an unnecessary hold for a first answer that still fits in a top-aligned view. The fix now skips it; a unit test also checks that a later native entry releases the hold without confusing the just-settled answer for later content.
- The touched browser spec passed all 10 cases after rebasing over the other reading-position fixes. All 42 focused web tests passed. The red and green frame samples are in `/var/tmp/agent-keep/quick-answer-moves-bubble-01mak53md9j5vsgckrqga3kzsf` on the test machine.

### Production limits

- This is Chromium on a synthetic host, not a live installation or a real phone. The keyboard case shrinks the focused Chromium content viewport from 844 to 540 px; it does not open an OS keyboard.
- A direct answer without a work summary still drops its sent bubble by 16 px even when no offer exists and the viewport does not resize. That is the work strip *inside* the transcript, not the waiting offer; it is recorded separately as @direct-reply-work-strip-fall.

### Decisions for later review

- **Keep the start of the turn as it is.** The reserved-answer and downward-growing prototypes left too much empty space. The fix is only for the offer's disappearance.
- **Measure the departing row, then put its space inside the reading view.** The alternative was to leave the offer, or its container, over the composer. That either leaves a stale action or withholds usable area from the reader. Measure at the actual width, rather than relying on desktop and phone constants.
- **Keep the instant transfer independent of the existing timed hold for rebuilt history.** A timer would just delay the same fall; animating the two together could produce a fall on the first frame.
- **Skip the hold for a first answer that still fits, not for every first answer.** The independent review found that a fitting top-aligned answer cannot fall. A long first answer can already be following at the end, so it still needs protection there.

## Prototype round (before the fix)

The round compared four ways to keep the sent message in place with the original production behaviour. Directions 2 and 3 were rejected because they reserved too much empty space.

Round: `design-system/prototypes/rounds/2026-12-24-viesti-paikallaan-1/` (`NOTES.md` has the directions, all measurements, costs and questions). Build with `node design-system/prototypes/build-round.mjs rounds/2026-12-24-viesti-paikallaan-1`.

## Where the movement comes from

A frame trace of the production code in the synthetic browser host corrects the earlier reading in this issue:

- **Up: the answer, not the work row.** The work row's space is already reserved when the message is sent, and the message did not move when the row became visible. The first one-line reply lifted it 59 px at 1440 px and 68 px at 390 px, and longer text lifted it further.
- **Down: the row above the message field.** While the agent works, a row offers the other conversations that wait for the person. When the turn ends the row goes and the message falls 45 px (1440) or 49 px (390). Without other waiting conversations there is no movement down.

So delaying the work row, or reserving its space, does not help by itself.

## Earlier decisions

Movement on a quick answer had not been decided before. Three decisions touch it: a reopened short conversation sits on the message field and grows upwards; a conversation started in the current view grows down from its first message, so that its first reply does not move it; and the offer row's space is reserved at the send. The recommended direction extends the second to a continued conversation.

## Directions

Movement of the message in px, up / down, at 1440 px and 390 px:

| | 1 s answer | 6 s answer | 40 s answer |
| --- | --- | --- | --- |
| Present (comparison) | 59/45, 68/49 | 166/45, 274/49 | 624/45, 756/49 |
| 1 Odottaa: the work row and the offer row wait 3 s | 103/0, 112/0 | 255/45, 367/49 | 713/45, 849/49 |
| 2 Varattu: room for the work row and a short answer is reserved | 0/0, 0/0 | 60/0, 168/0 | 519/0, 650/0 |
| 3 Kasvaa alas: everything new grows down from the message | 0/0, 0/0 | 0/0, 0/0 | 267–290/0, 457/0 |
| 4 Kentässä: the offer row is inside the empty field | 59/0, 68/0 | 166/0, 274/0 | 624/0, 756/0 |

**The prototype originally recommended 3.** Its cost is that the older conversation moves up a long way when the page turns (500–524 px on the first send at 1440 px, against 166 px today), and that empty space stays under a short answer until the next send or a reopening.

## Proof

- 60 measured cases: five behaviours, three answer lengths, a short and a long conversation, 1440 × 900 and 390 × 844, position read on every frame. The present behaviour in the round moves by the same amounts as the production trace.
- The 6 s answer moved by the same amounts at quarter speed (1440 px, short conversation).
- In the present behaviour and directions 2 and 3, a reader who had scrolled up kept their row while the answer arrived, and the jump to the latest message worked.
- `check-round.mjs`: 80 captures, all directions in light and dark at both widths, clean console. The page also ran in a `sandbox="allow-scripts"` frame, with its phone preview.

## Limits

- Chromium only; no real phone, no on-screen keyboard.
- The answers and their timing are invented. The scrolling, rows and field are the production components.
- Direction 3 is a prototype beside the production scroll code. Queued messages, turns the agent starts itself, opened tool output, the phone keyboard and window resizing need their own work in production.

## Prototype decisions

- **Four directions instead of three.** The task named four different things that could give way, and each has a different cost.
- **"Reserve the work row's place" became "reserve room for a short answer too".** The row's place is already reserved today, so the literal version would have equalled the present behaviour.
- **The offer row moved into the empty field, rather than floating over the conversation.** A floating row would cover the newest line of the answer.
- **When an answer fills the page in direction 3, the view follows its end as today.** The alternative is to stop and let the person scroll, which would change following for every long answer.
- **The present behaviour is a comparison switch, not an entry in the picker**, so it cannot be mistaken for a direction.

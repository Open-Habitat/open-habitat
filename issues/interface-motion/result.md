# Result

## Message from writing to answer, round 1

Round: `design-system/prototypes/rounds/2027-01-02-message-motion-1`. Its `NOTES.md` has the times, the cost of each direction, the recommendation and ideas for the other thirteen moments.

**Axis:** where a new thing comes from, answered the same way in sending (3), Stop (4), attachment (5), card (6) and answer ready (7).

| Direction | What it decides |
| --- | --- |
| 1 Kentästä | The field is the source: its box leaves as the message, Stop buds from Send, and a finished answer runs back into the field. The bold one. |
| 2 Laskeutuu | Things are laid down on the page: a short drop, no travel. |
| 3 Kirjoittuu | A caret writes each state; rows move like paper in a typewriter. |
| 4 Paikallaan | Only the jump is smoothed; new things fade in where they belong. |

Today's behaviour is a comparison state. The moments can be mixed; the page names the mix in one line.

**Recommended:** mix `1-1-2-2-3`. What is the person's own leaves from the field, what arrives is laid down, and a word is written.

**Host data assumed:** nothing new. A synthetic agent stands in for the host. After Stop, a queued message goes next; that is an assumption of the stand-in, not a proposal.

### Questions for Jari

1. Which mix, read from the page's line?
2. Does the message leave as the field's own box (1, several days of work) or is it laid down (2, some hours)? The rest of the recommendation stands with either.

### Found on the way, needed by any implementation

- `useRowFit` and `OfferCard` measure elements while they move and keep the wrong result.
- Following the end of the conversation by `scrollHeight` overshoots while something slides in from below.
- A sent picture needs its size before it has loaded.

None of these fails today, because nothing moves there yet.

### Evidence

Outside git in the conductor's prototype store, `proto/message-motion-1`: `view/` (the 85 s video and the live directions on one page), `lahde/` (the video's sources and checks) and `offline.html` (the round alone).

Checked: `check-round.mjs` (all directions, both themes, 1440 and 390 px); the round's `check-view.mjs` at 390, 760, 900, 1280 and 1920 px, again with the CPU slowed to a sixth; the joined page in a sandboxed frame under the host's content policy at 1280, 900 and 390 px, with typing and a pasted picture; the film against the round's own pictures.

## The sidebar: a new row, archiving, the first message, round 1

Round: `design-system/prototypes/rounds/2027-01-02-sidebar-motion-1`. Its `NOTES.md` has the times, the cost of each part, the recommendation and ideas for 8-13 and 15-18.

**Axis:** when the list moves, and what stands there until then. The language is the chosen one, *Laskeutuu*, in all three.

| Direction | What it decides |
| --- | --- |
| 1 Nosto | A leaving row is lifted away and a returning one laid back; the list closes once the hand has been still. |
| 2 Paikka | The list opens a visible place first and the row falls into it. In the first message: message, then row, then the name typed into it. |
| 3 Rivillään | The change stays on its row. An archived row dims with its own undo and the list settles when the hand has left; a new conversation is a row from the draft on. |

Today's behaviour and the handoff round's *same row* are comparison states. The three moments can be mixed; the page names the mix in one line.

**Recommended:** mix `1-3-2`. Rows arrive often, so the shortest movement; archiving is done in runs, so nothing moves and each can be undone where it was; a conversation is born seldom, so it may have an order.

**Host data assumed:** nothing new. A synthetic agent stands in for the host.

### Questions for Jari

1. Which mix, read from the page's line?
2. Does a swipe to the left archive on a phone? It is new; the button stays. Recommended: yes.
3. Does the undo live on the row until the hand leaves (3), or only in the notice at the top (1, 2)? On a phone the notice is behind the open drawer.

### Found on the way, needed by any implementation

- The list is only as tall as its rows, so the last row is cut while a shorter list is still closing.
- The notice restores only the latest archived conversation of a run.
- An undo that takes the archive button's place must not take the second half of a double press.

### Evidence

Outside git in the conductor's prototype store, `proto/sidebar-motion-1`: `view/` (the video and the live directions on one page), `lahde/` (the video's sources and checks) and `offline.html` (the round alone).

Checked: `check-round.mjs` (all directions, both themes, 1440 and 390 px); the round's `check-view.mjs` with a real mouse, touch and keyboard at 390, 760, 900, 1280 and 1920 px, again with the CPU slowed to a sixth; the joined page in a sandboxed frame under the host's content policy at 1280, 900 and 390 px in both themes; the video's pace against the clock.

No changelog line: nothing in the product changed.

## What opens beside and over the conversation, round 2

Round: `design-system/prototypes/rounds/2027-01-02-panels-motion-1`. Its `NOTES.md` lists every surface that opens beside, over or in place of something, the times, the work per kind and the faults of today's surfaces. It covers moments 9, 11, 12, 17 and 18 of the first round's work list.

**Axis:** where a surface comes from and where it goes, so that one always knows how to get back.

| Direction | What it decides |
| --- | --- |
| 1 Reunasta | Every surface has a home edge. It comes from there and returns there. |
| 2 Avaajasta | A surface grows out of what opened it and stays attached to it. |
| 3 Väistyen | The conversation moves aside and the surface was there all along. |
| 4 Pinoon | Surfaces are laid on a pile, and the one below stays visible. The bold one. |

Today's behaviour is a comparison state. Six kinds can be mixed (panel, questions, terminal, menu, window, phone), and the page names the mix in one line.

**Recommended:** mix `1-2-1-2-4-1`. Parts of the room come from their edge, small things from what opened them, and a decision comes to the front.

**Host data assumed:** nothing new.

### Questions for Jari

1. Which mix, read from the page's line?
2. Do the questions open above the field, so that the view being discussed stays beside them? The recommended mix does that; today they take the view's place.

### Found on the way

- On a phone the device's Back does not close the drawer or the terminal: filed as @phone-back-skips-drawer-and-terminal.
- The rest are design matters rather than defects, and are listed in `NOTES.md`: the same arrow means different things, a panel closes in three ways with three results, and `Esc` is lost once the view's own content has been pressed.

### Evidence

Outside git in the conductor's prototype store, `proto/panels-motion-1`: `view/` (the 88 s video and the live directions on one page), `lahde/` (the video's sources and checks) and `offline.html` (the round alone).

Checked: `check-round.mjs` (all directions, both themes, 1440 and 390 px); every part of the round's `check-view.mjs` at 390, 760, 900, 1280 and 1920 px, including closing in another order, fast reversal, swipes and a slowed CPU; the joined page in a sandboxed frame at 1280, 900 and 390 px in both themes; the film against the round's own pictures. Of 166 pictures, nine taken in the middle of a movement differ by about one 16 ms step; the rest match. Not tried on a real phone or with a real screen reader.

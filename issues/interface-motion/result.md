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

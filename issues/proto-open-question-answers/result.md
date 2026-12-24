# Prototype round 3: how the person asks the agent about an open question

Ready for Jari's choice. Rounds 1 and 2 are recorded in `item.md`.

- Source and notes in Finnish: `design-system/prototypes/rounds/2026-12-24-kysymyksiin-vastaaminen-3/` (`NOTES.md`).
- Built page: `design-system/prototypes/dist/2026-12-24-kysymyksiin-vastaaminen-3/offline.html`, not in git. Build it with `npm ci --prefix web` and `node design-system/prototypes/build-round.mjs rounds/2026-12-24-kysymyksiin-vastaaminen-3`.

Held constant from round 2: direction 2 *Sivu*. The panel turns into the question's own page, the answer buttons end the explanation, and answering returns to the list.

Axis: how the person asks the agent on that page.

1. **Ketju**: a separate button and field. Exchanges collect under the explanation, and the agent has answered a couple of likely questions in advance. (Recommended)
2. **Yksi kenttä**: one field at the foot of the page, with a switch between asking and answering.
3. **Kohta**: the person points at a paragraph or marks a passage, and the reply stays there.
4. **Uusi selitys**: the agent rewrites the explanation, and the page marks what changed.

Ketju is recommended because asking and answering happen in different places, so nobody has to check a switch before sending. The answers written in advance also help while the agent is busy or the connection is down.

Every direction shows the first question, waiting while the agent is busy, a reply arriving while the person is elsewhere, three questions in a row, a changed recommendation, a withdrawn question, a turn that ends without a reply, offline, and a question with no buttons.

## Questions for Jari

1. Which direction? (Recommended: 1.)
2. Does the agent write answers to likely questions in advance? (Recommended: yes, at most three.)
3. May the agent change its recommendation or withdraw the question after a clarification? (Recommended: yes, if the page always says so.)

## What the view assumes from the host

- Each clarification has its own id, and the agent's reply names it. One question can have several.
- The same `open_questions` action can move the recommendation or withdraw the question with a reason.
- "Queued" and "the agent stopped without answering" come from message delivery and the end of the turn. No waiting time is estimated.

None of this exists yet. It changes the agent tool and the browser contract, so it belongs in the implementation issue.

## Proof

- `check-round.mjs`: 348 captures, light and dark, 1440 and 390 px, no console errors.
- A separate browser script passed 54 checks over the four directions. Among them: the answer buttons do not move when a reply changes the recommendation; a press within 100 ms of the reply does not answer; Enter never sends an answer; a typed answer ending in a question mark is stopped; offline sends nothing and keeps the text; the phones work inside a sandboxed frame. The script is not committed.
- Screenshots: `/var/tmp/agent-keep/proto-open-question-answers-3/` on the machine where the round was built.

## Limits

- The texts are Finnish only, as in the earlier rounds. English and the other languages come with the implementation.
- Replies are scripted and arrive in 2.6 seconds. Any other question gets placeholder text. The ask field starts with an example; in production it is empty.
- Marking a passage was tried with a mouse only. On a phone the button beside each paragraph does the same; touch selection was not tested.
- In directions 1 to 3 the explanation keeps its old reasoning after the recommendation changes. Only direction 4 rewrites it.

## Decisions for later review

- **An answer ending in a question mark is stopped once.** Alternative: trust the field's label. An answer sent by mistake cannot be taken back from the agent.
- **Enter sends a question but not an answer.** Alternative: the same key in both. The difference costs one press and removes one way to answer by accident.
- **Answer presses are ignored for half a second after a reply arrives.** Alternative: accept them. The recommendation may have moved just before the press.
- **Asking in the ordinary message field is not a direction here.** It was direction 4 of round 2, and Jari chose another.
- **Nothing is sent by itself when the connection returns.** Alternative: queue the text. The person may have changed their mind while offline.

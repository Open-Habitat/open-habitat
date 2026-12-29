# The look of the open question card

## Round 1, waiting for the maintainer's choice

`design-system/prototypes/rounds/2026-12-29-question-card-look-1/` compares three ways to make the answers read as answers: **Yksi lista** (rows of one surface), **Sanan mittaiset** (buttons as wide as their words, the effect below) and **Suositus edellä** (the recommended answer is a full action in its own place). `NOTES.md` there has the costs, the height of every case against today's, the calls that open any state and what the implementation needs.

Recommendation: **Yksi lista**. Its shape holds for two short answers and for three that wrap, and nothing moves when the recommendation changes. For the case that prompted the round the card is 183 px tall against today's 279 px in the panel, and 215 against 298 on a phone. Long answers take about as much room as today in this direction and more in the other two.

Two questions wait: which direction, and whether *Lisätietoa* may be a link although a control named in words normally has a surface.

## Verified

The round's page was opened as a Habitat view, in a sandboxed frame under the view policy, at 390, 760, 900 and 1280 px in both themes: every direction and case on the card and on the question's page, answering, the double press, asking, the unsent own answer, keyboard order and focus, and 44 px press areas on the phone. `check-round.mjs` passes. The pictures were read by eye.

Not verified: high contrast, a real phone, a screen reader, the read-only view of a shared conversation and an offline card. The round does not draw the last two.

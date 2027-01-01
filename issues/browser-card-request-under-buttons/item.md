---
created: 2027-01-01
updated: 2027-01-01
type: bug
reporter: jari
status: testing
priority: high
preparation: ready
lane: unlaned
---

# The browser card's request runs under its buttons

## Description

When the agent asks for help in the server browser, the card in the conversation shows its request on one line under *Waiting for you in the browser*. With a request of ordinary length the line runs under *Take control and do it* and *Look first* and on to the card's edge, so neither the request nor the buttons can be read properly, and the end of the request cannot be seen without opening the card. Seen on 0.6.0 in a wide conversation (about 750 CSS px), dark theme, English interface.

The request is the one thing the person has to read before acting: which account to sign in with and why.

## Acceptance Criteria

- [x] The whole request can be read on the closed card, wrapped over as many lines as it needs, and never runs under a button or past the card.
- [x] The buttons stay reachable at 390, 750 and 1280 px, with a long request, a long unbroken word and the longest interface language.
- [x] The card's other states (in control, done, several cards) keep their layout.

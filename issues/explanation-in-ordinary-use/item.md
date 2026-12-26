---
created: 2026-12-26
updated: 2026-12-26
type: feature
reporter: jari
status: testing
priority: normal
related: ['@explain-mode-unnoticed']
preparation: ready
lane: explain
lane_seq: 10
---

# An explanation grows at the pointer and can be held in place

A person comes across the explanations in ordinary use. The maintainer has chosen how (@explain-mode-unnoticed): the name shown at the pointer grows into the explanation when the pointer stays (*Kasvaa*, round 2), an explanation can be held in place (*Kiinnitetty*, round 3), and a held one looks like *Nosto*: the control and its explanation are one raised green surface (round 4, seen on all 37 kinds of place and accepted on 26.12.2026).

The specification is the rounds `design-system/prototypes/rounds/2026-12-25-selitan-loytyminen-2`, `2026-12-26-selitan-loytyminen-3` and `2026-12-26-selitan-loytyminen-4` (direction 3) with their `NOTES.md`; round 4's *Mitä toteutus tarvitsee* is the list for all four.

## Next action

Implement the browser's part, two landable pieces:

- The box at the pointer: the name at 250 ms, the explanation at 1100 ms, round 2's rules for closing and falling silent, and the step from it into Explain mode at the same control.
- `PinnedNote` in the *Nosto* look only, with its placement as a pure function with unit tests, following the control when scrolling, the order of Esc, the screen reader's text, the phone, and catalog states. One is held at a time, in this tab only. What asks for one to be opened is a function of the browser's own; the agent's command that calls it is @agent-shows-a-place.

Two faults of the prototype are put right: the mark of a row partly under the list's fixed quick buttons is drawn over them, and the raise that should take 220 ms is over in about 50 ms for the eye, because it grows from the edges of the screen instead of the box.

## Acceptance Criteria

- [ ] Resting on a control brings its name and then its explanation, at the chosen times, and moving on closes it.
- [ ] A held explanation stays while the pointer moves, and goes by its own button, Esc, or when its control is gone or less than half in sight.
- [ ] On every kind of place of round 4 the box is on the screen and leaves its control uncovered, at 1440 and 390 px, light and dark.
- [ ] With reduced motion nothing moves.

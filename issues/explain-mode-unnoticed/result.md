# Result

Three rounds so far, all under `design-system/prototypes/rounds/`. Round 1
(`2026-12-25-selitan-loytyminen-1`) chose *Ihmetellessä*; round 2
(`2026-12-25-selitan-loytyminen-2`) chose *Kasvaa* with its proposed times.
Round 3 is ready and waits for the maintainer's choice:
`2026-12-26-selitan-loytyminen-3`. Its `NOTES.md` has what closes each
direction, the costs, what the implementation needs and the open questions.

The axis is what holds an explanation that the agent opens, and what lets it
go. An explanation that comes from hovering belongs to the pointer and is
Kasvaa in each direction; one asked for in words belongs to its control.

1. **Kiinnitetty** (recommended): the same box, fastened to its control with a
   ring and a close button. The pointer wanders and other controls answer as
   usual. It goes with its button, Esc, a press on the control, sending the
   next message, another page or scrolling the control away.
2. **Osoitus**: the explanation is in the reply; the screen shows a ring and,
   for two seconds, a line from the reply to it. The ring goes when the
   pointer has found the control. It may show two places at once.
3. **Lukittu tila**: Explain mode opens at the control and its card stays; a
   press on another control explains that one. Writing ends it, because the
   mode does not send messages.

Round 2's conditions for opening by itself and its one agent command stay;
only direction 2 loosens "one place only". Whether the agent may open a place
by itself is a new authority and still the maintainer's decision.

Build: `node design-system/prototypes/build-round.mjs rounds/2026-12-26-selitan-loytyminen-3`.
Checked with `check-round.mjs` (104 captures), and in a sandboxed frame with
the view content policy: a script moved the pointer from the message field to
the control and past others and recorded what was open, and the page's controls
were pressed, light and dark, at 1280 and 390 px, without an error. Touch was
emulated; no real phone or screen reader was used.

No product code changed. The first acceptance criterion waits for the choice,
the second for the implementation.

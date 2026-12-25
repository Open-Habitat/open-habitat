# Result

Round 1 (`design-system/prototypes/rounds/2026-12-25-selitan-loytyminen-1`)
asked when a person meets Explain mode; direction 2, *Ihmetellessä*, was
chosen. Round 2 is ready and waits for the maintainer's choice:
`design-system/prototypes/rounds/2026-12-25-selitan-loytyminen-2` (`NOTES.md` has the
times, the costs, asking the agent and the open questions).

The axis is what brings the explanation out:

1. **Kasvaa**: the name at 250 ms, then the same box grows into the
   explanation at 1100 ms while the name stays in place.
2. **Pyydettäessä**: the name with a `?` at 100 ms, the explanation only when
   asked. The `?` key does not work while the caret is in the message field.
3. **Lämpenee** (recommended): the first explanation at 1300 ms, after which
   the neighbouring controls answer at once until the box has been gone for
   700 ms.

A panel on the page has the times as sliders and presets and gives the chosen
values as text. The step into Explain mode lands on the same control and keeps
a half-written message, the focus and an open menu.

Asking the agent: the answer in words, with a row that opens Explain mode at
the control; it opens by itself only while the person who asked is still
waiting and the control is in sight. The smallest addition is one agent command
with a closed list of places, one entry in the conversation's own history and
the row in the browser. "Open the browser so that I see it"
(@server-browser-hard-to-find) can be the same command with another place. It
gives the agent a new authority, so it waits for the maintainer's decision.

Build: `node design-system/prototypes/build-round.mjs rounds/2026-12-25-selitan-loytyminen-2`.
Checked with `check-round.mjs` (100 captures), and in a sandboxed frame with
the view content policy: a script moved the pointer and recorded when each box
came and went, and the page's controls were pressed, light and dark, at 1280
and 390 px, without an error. The long press was tried with emulated touch
only, not on an iPhone or Android device.

No product code changed. The first acceptance criterion waits for the choice,
the second for the implementation.

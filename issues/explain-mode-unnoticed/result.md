# Result

Prototype round 1 is ready and waits for the maintainer's choice:
`design-system/prototypes/rounds/2026-12-25-selitan-loytyminen-1` (`NOTES.md`
there has what hides Explain mode today, the costs and the open questions).

The axis is when a person meets Explain mode:

1. **Näkyvissä**: a *Mikä tämä on?* button in one place on every page.
2. **Ihmetellessä** (recommended): resting on a control for a second, or a long
   press, shows that control's own explanation and offers the rest. On a phone
   the ⋯ menu's last row explains the menu's rows in place.
3. **Katselemalla**: a page of things to do, each opening its real place with
   its explanation.

The main reason people miss it today: nothing connects it to the moment of
wondering. A tooltip gives only a name, the button sits beside Archive as if it
belonged to the conversation, and the start page and phone keep it in a menu.

Build: `node design-system/prototypes/build-round.mjs rounds/2026-12-25-selitan-loytyminen-1`.
Checked with `check-round.mjs` (92 captures) and in a sandboxed frame with the
content policy `viewCSP` sends, light and dark, at 1280 and 390 px. The long
press was tried with emulated touch only, not on an iPhone or Android device.

No product code changed. The first acceptance criterion waits for the choice,
the second for the implementation.

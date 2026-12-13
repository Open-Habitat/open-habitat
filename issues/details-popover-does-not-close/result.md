# Conversation Details dismissal

Esc and a pointer press outside Details close it and return focus to the control that opened it. Inside presses leave it open; copying still works, and the settings action can still navigate. Details shares the nonmodal menu’s outside-press handling and does not take Escape from a composing input method.

## Verification

- Focused web checks: lint, typecheck, and 2,591 unit and component tests passed. The new cases cover Escape from inside Details, IME composition, and opening from the menu and the model chip.
- `details-popover.spec.ts`: all six executions passed (desktop and touch-enabled phone width, `--repeat-each 3`, two workers). It checks that copying leaves Details open, dismisses with Escape and an outside press, and verifies focus after both.
- `lab-phone-header.spec.ts`: all three cases passed, including phone header accessibility at 360 and 390 px and leaving Details to open the terminal.
- Focused self-review: checked event ordering, listener cleanup, and opener focus. The change is confined to browser interaction; it changes no session, contract, daemon, or authorization behavior.

## Live check

After deployment, open Tiedot in a conversation. Copy a value and check that Tiedot stays open. Press Esc, then reopen it and press outside. Both should close Tiedot and return focus to its opener. On a phone, open it from the header menu and tap outside. The automated checks above used a running production build with a synthetic host, not a deployed installation.

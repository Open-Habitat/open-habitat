---
created: 2026-12-27
updated: 2026-12-28
type: bug
reporter: agent
status: in-progress
priority: normal
---

# Stop disappears for a moment after the first send

## Description

After the first message of a new conversation, the composer's Stop can vanish and come back while the conversation goes from starting to working. The message and the turn are unaffected, but for that time the turn cannot be stopped from the composer. The lab case `lab-send-flicker.spec.ts` (`pi-slow-start`, 390 and 1440 px) shows it in roughly one run in five on a fast machine.

Two gaps were traced at 390 px, in milliseconds from the start of the measurement:

- Send at 90, Stop shown at 106, gone at 214, back at 1629. The turn itself was visible from 1400. The gap is between "starting" (`onStopWaiting`) and the first status that says the run is active.
- Send at 56, Stop shown at 67, gone at 1451 in the same frame as the turn appeared, back at 1675. The composer already knows that the agent works, while the status read that gives `onInterrupt` is still on its way.

In both, `stopTarget` in `Composer.tsx` is null because neither `onStopWaiting`, `onInterrupt` nor `recheckingStop` covers the change from one state to the next. The earlier repair is in `send-message-flicker`; it covered a recheck of a known state, not this change.

The slow-start cases are marked `test.fixme` until this is repaired.

## Acceptance Criteria

- [x] From the first send until the first turn ends, Stop stays in its place; it may be unavailable for a moment, but is not removed.
- [x] A press during the change stops the message or the turn once, or says that it is not possible yet.
- [x] The slow-start cases run again and pass at least 60 repeats at both widths.

---
created: 2026-12-25
updated: 2026-12-25
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@schedule-fallback-browser']
lane: unlaned
preparation: ready
provenance: chat
source_ref: chat:2026-12-25/schedule-model-saves-on-pick
---

# Choosing a schedule's model saves it at once

On a schedule's page, choosing a model or a fallback takes a click on the model and then *Save*. A person who picks a model and clicks elsewhere loses the choice without a word (maintainer, 25.12.2026).

## Next action

Clicking a model in the schedule's Model or Fallback list chooses it: it is saved at once, the list closes and the row shows the new model. The separate *Save* button goes away.

- *No fallback* and the default model work the same way.
- What a person has to know about the choice (billed by use, the same subscription as the schedule's own model) is still visible after choosing, on the row, and in the list before it.
- A click outside or Escape closes the list; nothing is lost, because nothing is pending.
- If saving fails, the list stays or reopens with the reason, and the row shows what is really stored.
- With a keyboard, moving through the list does not save each model on the way; Enter or Space does.
- Changing the model of a schedule that is paused does not resume it, as today.

## Acceptance Criteria

- [x] One click changes the model and one the fallback, with a mouse, by touch and with a keyboard.
- [x] A failed save is told and the row stays true.

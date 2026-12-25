---
created: 2026-12-25
updated: 2026-12-25
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@conversation-owns-what-runs', '@conversation-worker-takeover']
lane: unlaned
preparation: ready
provenance: conductor
---

# Taking over workers ends the old conversation's waits

ADR 0052, slice 4. When a conversation takes over runs from another (`open-habitat agent run update`), the old conversation keeps its `taskfleet run wait` for them. It is then woken for workers it no longer owns, and two agents can act on the same worker.

## Next action

- When runs move to another conversation, an automatic wait in the old conversation stops when every run it names has moved. A wait that also names a run that stays is left running.
- Habitat leaves a line in the old conversation saying which runs moved and where, and its agent learns the same at its next turn: it no longer waits for them, answers them or lands them. This starts no turn by itself.
- The rail does not hold the old conversation in Running for a wait that was stopped.
- A handoff keeps working as today: its waits already stop.
- If the wait cannot be stopped or its runs cannot be read, the takeover still succeeds and the result says so.

## Acceptance Criteria

- [x] After a takeover the old conversation is not woken by the moved run.
- [x] A mixed wait still wakes the old conversation for the run it kept.
- [x] The old agent's next turn names the moved runs.

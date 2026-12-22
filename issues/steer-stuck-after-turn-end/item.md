---
created: 2026-12-22
updated: 2026-12-22
type: bug
reporter: jari
status: open
priority: high
lane: steer-stuck-after-turn-end
preparation: ready
---

# A steering message sent as the turn ends stays queued on an idle agent

_Source: chat_

## Description

On a pilot installation (v0.1.23) the person sent a steering message ("Ohjaus") while the agent was writing its final reply. The turn then ended (`agent_end`, `agent_settled`), Pi went idle with `run_active: false`, and the message stayed in Pi's steering queue (`queue.steering` non-empty) shown as "Odottaa agenttia · Ohjaus · seuraavassa välivaiheessa". No later step comes, so the message is never delivered; the conversation looks stuck until the person restores the message to the field and sends it again.

## Expected

A steering message that is still queued when the turn ends is delivered as the next turn (as a follow-up would be), without the person doing anything. The queue row never says "next step" for an idle agent.

## Acceptance Criteria

- [ ] Root cause recorded (Pi steering-queue semantics at turn end vs. Habitat dispatch).
- [ ] An idle agent with a non-empty steering queue starts a turn with that message, once; no duplicate if Pi itself drains it.
- [ ] Regression test (Go and browser): steer sent during the final message, turn ends, message is delivered and answered.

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

- [x] Root cause recorded (Pi steering-queue semantics at turn end vs. Habitat dispatch).
- [ ] An idle agent with a non-empty steering queue starts a turn with that message, once; no duplicate if Pi itself drains it.
- [ ] Regression test (Go and browser): steer sent during the final message, turn ends, message is delivered and answered.

## Comments

### 2026-12-22T13:00:44Z · @worker

Reproduced with the pinned Pi 1.10.0, a synthetic model, and a settlement hook held open after an ordinary final reply. Pi checks both queues during the native run and again before settlement. Its direct `steer` RPC can nevertheless accept a message after the last check, while the `agent_settled` hooks are still running; the low-level `agent_end` alone is not the final boundary. When those hooks finish, the session reports settled, but no remaining code polls the new queue entry. The synthetic model saw no second request on the original path.

The Habitat streaming-prompt prototype answered the late steer once when the prompt arrived entirely inside settlement, and left native delivery alone during ordinary streaming. It did not survive the adjacent boundary: with a gated input hook, the new prompt started inference before the prior `agent_settled` and the controller then reported idle while that new response was still streaming. A settlement dialog already open when the prompt is submitted also expired the native receipt instead of waiting for the answer. Keeping slash input on the old path to avoid executing extension commands still strands slash-prefixed messages.

Do not land the prototype. Pi owns the transformed, potentially image-bearing queue. The RPC clear operation removes both queues and returns text, not the original queued messages; clearing and resending cannot preserve the receipt, content, and hooks. The recommended fix is for Pi to make the post-input decision atomically: deliver through its live queue if it still owns an eligible run, otherwise retain the prepared input and start once after settlement (without re-running input handlers or overriding Stop). No live conversation was changed or replayed.

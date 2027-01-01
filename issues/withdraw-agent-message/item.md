---
created: 2027-01-01
updated: 2027-01-01
type: feature
reporter: jari
status: testing
priority: normal
related: ['@agent-agent-message']
provenance: agent
source_ref: withdraw-agent-message-20270101
lane: unlaned
preparation: ready
---

# Withdraw an agent message before Habitat hands it to Pi

## Description

An agent sent a follow-up to another conversation with `open-habitat agent message create`. The reply showed `state: held`. Before the receiver had started, the owner said the message was not needed. `agent message` has only `create`, so the sender could not withdraw it, and it started a turn in the other conversation. Anonymised report from a production installation, 2027-01-01.

## Expected

A command withdraws a message by its ID while Habitat is holding it. Once Habitat has committed the handoff to Pi, say it can no longer be withdrawn; distinguish waiting in Pi's queue from started when known.

## To settle

- Withdrawal and handoff can race: exactly one wins, and the reply names which. A lost reply can be settled by asking again.
- The sending conversation already shows the sent message. It should show that the message was withdrawn, and the receiving one should no longer list it as waiting.
- Only the conversation that sent the message, or the owner, can withdraw it.
- The owner may want the same in the browser; decide separately.

## Acceptance Criteria

- [ ] A message still held by Habitat can be withdrawn by its ID and never starts a turn afterwards, also across a restart.
- [ ] Once handed off to Pi, withdrawal changes nothing and says the message can no longer be withdrawn. Say whether it is queued or started when known.
- [ ] Repeating the command gives the same withdrawal outcome.
- [ ] The agent skill and the command's help mention it.

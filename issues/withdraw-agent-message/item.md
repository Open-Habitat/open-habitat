---
created: 2027-01-01
updated: 2027-01-01
type: feature
reporter: jari
status: open
priority: normal
related: ['@agent-agent-message']
provenance: agent
source_ref: withdraw-agent-message-20270101
lane: unlaned
preparation: ready
---

# Withdraw a held or queued agent message

## Description

An agent sent a follow-up to another conversation with `open-habitat agent message create`. The reply showed `state: held`. Before the receiver had started, the owner said the message was not needed. `agent message` has only `create`, so the sender could not withdraw it, and it started a turn in the other conversation. Anonymised report from a production installation, 2027-01-01.

## Expected

A command withdraws a message by its ID while it is held or queued, and says clearly when it has already been delivered.

## To settle

- Withdrawal and delivery can race: exactly one wins, and the reply names which. A lost reply can be settled by asking again.
- The sending conversation already shows the sent message. It should show that the message was withdrawn, and the receiving one should no longer list it as waiting.
- Only the conversation that sent the message, or the owner, can withdraw it.
- The owner may want the same in the browser; decide separately.

## Acceptance Criteria

- [ ] A held or queued message can be withdrawn by its ID and never starts a turn afterwards, also across a restart.
- [ ] Withdrawing a delivered message changes nothing and says that it was delivered.
- [ ] Repeating the command gives the same answer.
- [ ] The agent skill and the command's help mention it.

---
created: 2027-01-01
updated: 2027-01-01
type: feature
reporter: jari
status: testing
priority: normal
related: ['@handoff-asks-about-own-waits']
provenance: agent
source_ref: archive-own-conversation-20270101
lane: unlaned
preparation: ready
---

# An agent can archive its own conversation when its reply ends

## Description

The person asked an agent to finish its work and then archive its own conversation. `open-habitat agent conversation update --archived` was refused because the agent's own reply was still running, and nothing else lets an agent ask for it. The agent wrote a detached timer that retried up to five times after the reply, and told the person to archive the conversation by hand if it was still there ten minutes later. Reported from the maintainer's installation on 0.6.0, 2027-01-01.

The workaround is poor: a detached process is on no list, it may end without anybody knowing, and the person is left checking whether a thing they asked for happened.

## Expected

An agent can ask that its own conversation is archived once the current reply has ended. Habitat does it, and the agent's reply can say so without a reservation.

## To settle

- What takes the request back: a new message from the person before the reply ends should, and probably also an open question or a pending permission.
- Archiving stops background work and cancels wakes. What would need the person's agreement today must be refused when the agent asks, not discovered after the reply, when nobody can answer. A plain run wait needs no agreement.
- If archiving fails after the reply, the conversation stays in the rail and says why.
- It survives a daemon restart, or its loss is visible.
- Only the agent's own conversation, and only when the person has asked; the agent skill says so.

## Acceptance Criteria

- [ ] An agent that is asked to archive its conversation when done does it with one command, and the conversation leaves the rail after the reply has been saved.
- [ ] A message sent before that keeps the conversation open.
- [ ] Anything that needs the person's agreement is named in the command's reply, and nothing is scheduled.
- [ ] The agent skill describes this instead of leaving the agent to invent a timer.

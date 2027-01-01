---
created: 2027-01-01
updated: 2027-01-01
type: feature
reporter: jari
status: testing
priority: normal
related: ['@m365-teams-messages']
preparation: ready
lane: unlaned
---

# Teams messages say that an agent helped to send them

## Description

A Teams message that an agent writes goes out in the person's name and looks as if the person had written it. An administrator at a pilot installation has kept Teams sending off partly for this reason, and asked for an identity of the agent's own. The maintainer suggested a line in the message instead, added by Habitat itself in the way a phone adds its signature, for example in italics at the end: *Sent with the help of Anna's agent*. The administrator found that it serves the same purpose (31.12.2026), and expects that being open about what a person wrote and what is automated will become ordinary.

Who may send is already a choice of each person through the connection's level, and each send asks for approval. This adds the line, so that it does not depend on the agent remembering an instruction.

## Decision

After round 1 (1.1.2027) the maintainer wants to continue from *Oma rivi*, changed:

- It is the agent's **signature** (or a better name), not a "line".
- People write it themselves and shape it as they like. It is added automatically, and it can also be changed right there on the approval card.
- The interface does not talk about an administrator requiring it. An installation may still be configured so.

After round 2 (1.1.2027): all of its directions are too complicated. **Only a settings page** that shows what the signature is, and where it can be turned off in one way or another. Nothing about it is edited or chosen on the approval card.

Round 3 (1.1.2027): the maintainer chose *Kytkin*. One card on a Teams page in Settings with the text and *On / Off*; the words are kept while it is off.

## Next action

Try **Settings → Teams**, change the signature, and ask the agent to send a message. The approval should show the signature in the message itself. See [the implementation and checks](result.md).

The signature applies to sends made by the agent, including text dictated word for word. Mail and editing a sent message are outside this change.

## Acceptance Criteria

- [x] The maintainer has chosen the wording, the place and who decides.
- [x] A Teams message sent through the agent's connection carries the line without the agent having to write it, and the agent cannot leave it out when it is required.
- [x] The approval card shows the message exactly as it will be sent, with the line.

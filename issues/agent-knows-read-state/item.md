---
created: 2026-12-16
updated: 2026-12-16
type: feature
reporter: jari
status: testing
priority: normal
lane: agent-read-state
preparation: ready
---

# Let the agent know what the person has read

_Source: chat_

## Description

The agent does not know what the person has read. A conductor agent kept repeating the list of open questions at the end of every reply, because nothing told it that the person had seen them. The person is not at the keyboard all the time. They come back and read several replies at once, so a reply should be written for that later reading.

The maintainer's idea (16.12.2026): tell the agent about reading and unread state.
- **Agent running:** deliver a light notification into the running turn, for example "the person has now read your replies up to X".
- **Agent idle:** do not wake it. Attach the read state to the person's next message instead.
- A run of unread replies before the person's new message is itself a signal of what they have and have not read.

This is an idea to design, not an agreed feature. To settle:
- what counts as "read": the row seen at its end, the conversation opened, or Uutta, kun olit poissa cleared;
- how the agent receives it: a steer-like event, a field on the next user message, or a tool the agent can query;
- what the agent is expected to do with it: stop repeating, summarise what the person missed, or adapt the next reply;
- multi-device and multiplayer (whose reading counts);
- privacy and noise: whether per-reply read state is too much detail;
- cost: never wake an idle agent, and never spend a model turn just to say "read".

Related: `new-since-away` (the read-position model), `rail-open-questions-yours`, `agent-agent-messages`.

## Comments

### 2026-12-16T10:25:30Z · @agent

The [design draft](design.md) is ready for discussion. The maintainer’s choice is whether to try a send-time hint first or include silent updates during work.

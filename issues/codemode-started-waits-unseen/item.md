---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: testing
priority: normal
preparation: ready
lane: unlaned
---

# Waits started from a codemode script are not seen, and the agent is told nobody waits

## Description

Seven run waits were started with the process tool from inside one codemode script (`tools.process({action: "start", …})`, 0.7.0, 2027-01-01). They were running and listed by the process tool. When the reply ended, Habitat still told the agent that exactly these seven runs had nothing waiting for them. Two waits started with the process tool directly, in the same conversation, were recognised.

The likely cause, not verified: the reminder learns of waits from tool calls in the session and does not see calls nested in a script. The same reading may decide where the conversation waits in the rail, what an archive or a handoff names, and what is reported as stopped after a restart; check those too.

The effect is a needless extra turn, and an agent that believes the notice starts every wait twice.

## Acceptance Criteria

- [x] A process started from a codemode script counts the same as one started directly: for the reminder, the rail section, archiving, a handoff and the notice after a restart.

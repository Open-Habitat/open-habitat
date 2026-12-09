---
created: 2026-12-09
updated: 2026-12-09
type: bug
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-0812/agents-misplace-rail-section
lane: unlaned
preparation: reviewing
---

# Agents leave conversations in Sinun vuorosi while their own work is still running

## Description

Maintainer report 9.12., seen in several conversations: agents leave a conversation in Sinun vuorosi when nothing waits for the person, although workers or waits the agent will report on are still running; it should be in Käynnissä.

Conductor's own account from one such conversation (the conductor is an agent with the host-context guidance):
- The default after every reply is Sinun vuorosi, and Käynnissä needs an explicit `open-habitat agent section update --current --section running` as the last tool call of every such turn. On short replies (a decision recorded, an install verified) the agent simply forgot it; nothing reminds it.
- The agent appended the still-open older questions to every progress report ("X still waits for your answer"). That technically makes every report "ask something", so every report lands in Sinun vuorosi, and the person cannot tell a new question from a reminder.
- The guidance itself (host-context.md, "The rail") is correct but relies on per-turn discipline.

Investigate and propose a fix with the least reliance on agent discipline: for example, when the conversation has live process-tool waits or Taskfleet runs it started and the turn ends without a new question, Habitat defaults to Käynnissä unless the agent marks Sinun vuorosi; and guidance that a reminder of an older open question is not a new ask. Decide with evidence from the daemon's section logic and the host context.

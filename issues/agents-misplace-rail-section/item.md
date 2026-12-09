---
created: 2026-12-09
updated: 2026-12-09
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:conductor-0812/agents-misplace-rail-section
lane: unlaned
preparation: ready
closed: 2026-12-09
---

# Agents leave conversations in Sinun vuorosi while their own work is still running

## Description

Maintainer report 9.12., seen in several conversations: agents leave a conversation in Sinun vuorosi when nothing waits for the person, although workers or waits the agent will report on are still running; it should be in Käynnissä.

Conductor's own account from one such conversation (the conductor is an agent with the host-context guidance):
- The default after every reply is Sinun vuorosi, and Käynnissä needs an explicit `open-habitat agent section update --current --section running` as the last tool call of every such turn. On short replies (a decision recorded, an install verified) the agent simply forgot it; nothing reminds it.
- The agent appended the still-open older questions to every progress report ("X still waits for your answer"). That technically makes every report "ask something", so every report lands in Sinun vuorosi, and the person cannot tell a new question from a reminder.
- The guidance itself (host-context.md, "The rail") is correct but relies on per-turn discipline.

Investigate and propose a fix with the least reliance on agent discipline: for example, when the conversation has live process-tool waits or Taskfleet runs it started and the turn ends without a new question, Habitat defaults to Käynnissä unless the agent marks Sinun vuorosi; and guidance that a reminder of an older open question is not a new ask. Decide with evidence from the daemon's section logic and the host context.

## Decisions

### 2026-12-09T04:55:19Z · @jari

(via conductor) Jari 9.12.: no fix where Habitat infers the section from the reply or from run state on the agent's behalf. The agent decides. What to design is a more sensible default for the agent: for example that the agent can change the default, or that Käynnissä is the default in situations like live waits, with the agent raising Sinun vuorosi when it really asks. Discuss options with the maintainer before implementation.

### 2026-12-09T19:28:26Z · @jari

(via conductor) Jari 9.12.: option 1. When the agent has its own waits running that will wake it (process-tool waits, Taskfleet run waits it started), the default after its reply is Käynnissä; the agent raises the conversation to Sinun vuorosi explicitly when it asks something or has a result to read. The agent still decides; only the default changes. When the waits end or cannot be verified, today's default applies. The guidance also says that reminding about an older open question is not a new ask. Next action: implement.

## Resolution

### 2026-12-09T19:55:23Z · @issuectl

Verified own waking waits now keep settled progress replies in Käynnissä by default. Explicit choices and personal marks take precedence.

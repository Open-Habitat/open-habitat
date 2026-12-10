---
created: 2026-12-10
updated: 2026-12-10
type: bug
reporter: jari
status: fixed
priority: normal
provenance: maintainer
source_ref: chat:2026-12-10/running-not-shown
lane: unlaned
closed: 2026-12-10
closed_by: agent
---

# section update --section running is accepted but the conversation stays in Sinun vuorosi

## Description

Maintainer report (10.12.2026, a pilot installation on 0.1.14). The person asked the agent to move the conversation to Käynnissä. The agent ran 'open-habitat agent section update --current --section running' and got changed:true, agent_section running. It told the person it had moved the conversation, and that a wake at 9.05 would bring it back. The rail still showed the conversation in Sinun vuorosi. The only pending work was a wake. Likely cause: running is honoured only while Habitat sees live work, so after the turn ends the choice falls back without telling anyone. Expected: (1) while a wake is pending, an explicit running choice holds, as with the default in wake-defaults-to-running. (2) When a choice will not be honoured, the CLI refuses it or reports the effective section, so the agent cannot claim a move that did not happen.

---
created: 2026-12-24
updated: 2026-12-24
type: feature
reporter: jari
status: untriaged
priority: normal
provenance: chat
source_ref: chat:open-habitat-dev/2026-12-24/handoff-questions
---

# A conversation handoff carries the agent's open questions along

## Description

An agent can leave questions for the person above the message field, and work goes on while they wait. When the conversation is handed over, the questions stay with the archived one. The successor starts with none, and the person sees the question only if the old agent wrote it into the opening and the new agent asks it again, in new words and without the discussion behind it.

Expected: unanswered questions move with the handoff, as workers and wakes do, with their text, options and entry key, so that an answer given just before or after the switch reaches the successor once. The old conversation shows that they moved. If the switch fails, they stay where they were.

ADR 0052 lists the question as belonging to the conversation, but its handoff table does not say what happens to it.

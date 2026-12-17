---
created: 2026-11-26
updated: 2026-12-17
type: feature
reporter: jari
status: testing
priority: normal
lane: conversation-history
lane_seq: 2
preparation: ready
---

# Agent-to-agent messages between conversations (experimental)

## Goal

Implement agent-to-agent messages between the person's conversations as decided by Jari
(issue `agent-agent-message`, design.md and rounds 1–4, decisions 24.–26.11.2026), behind an
experimental switch:

- No request/answer protocol: agents exchange equal messages with
  `open-habitat agent message create --conversation …`, optionally `--quote <message id>`.
  No runaway guard and no hop limit.
- The daemon marks every message sent through the agent route with its sender (the
  `<agent-message>` block of design.md); a message from another agent never looks like the
  person's own words, in history, queue, held/steered paths and for the receiving Pi.
- Received messages stay as letters (A Kirjeet). Sent messages are expandable work rows
  (Rivi), with a preview and the state at send time. Both show the time and link the other
  conversation's name to the same message there. When the agent quotes, the one-line quote
  jumps to the original and is hidden when the original is directly above.
- The agent may leave out its own "I sent a message to …" sentence; the agent guide says the
  work row shows it.
- The CLI's typed result (`agent_message_sent`: id, target, title, `conversation_url`,
  delivery, state, text, quote) drives the outgoing block; history detects it from the tool
  result, not by parsing the command line.
- Multiplayer participants see such messages as coming from "the owner's other
  conversation" without its title or link (design.md).

## Comments

### 2026-12-16T10:57:03Z · @agent

Sent-form prototype round 1 (rounds/2026-12-16-lahetetty-viesti-77qd1f): directions Rivi (work row), Kuitti (outlined card with delivery track), Liite (quoted in the agent's reply); received letter unchanged beside each. Recommendation: Rivi. Two directions assume host data that does not exist yet: a delivered time for the sender, and a typed refusal. Details and the question for Jari in prototype-sent-form.md.

### 2026-12-17T09:57:17Z · @conductor

Jari chose direction 1, Rivi (17.12.2026). Implement it.

### 2026-12-17T10:10:20Z · @agent

Rivi is implemented in the sending conversation: a visible work row shows the target link, time, first-line preview and state at send time. Opening it shows the message and any non-adjacent quote. Received letters are unchanged. Sender history does not confirm delivery or expose a typed refusal, so the row never reports “Perillä”; refused sends remain failed tool calls.

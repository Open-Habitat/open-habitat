---
created: 2026-12-24
updated: 2026-12-24
type: improvement
status: in-progress
priority: normal
related: ['@conversation-owns-what-runs']
preparation: ready
lane: conversation-owns-what-runs
lane_seq: 10
---

# Archiving stops the background processes a conversation's Pi runs

First slice of ADR 0052 (`docs/decisions/adr-0052-conversation-owns-what-runs.md`, "Order of work" 1). An archived conversation's Pi and its background processes keep running today, hidden, and hold one of the person's places.

- [x] Archiving a conversation with a running background process names it once and asks; agreeing stops exactly those instances, proves that each ended, stops Pi, and only then archives.
- [x] Nothing running, or only wakes and `taskfleet run wait`: no question, as fast as today.
- [x] A process that started after the question is asked about again.
- [x] Something that does not stop, or a Pi whose end cannot be shown, refuses the archive and says what was stopped and what was not.
- [x] The notice says what was stopped and that Restore does not start it. The agent learns it at its next start.
- [x] The agent's stop text says that a process detached from bash is not stopped with Pi.
- [x] `agent archive` follows the same rule, with an explicit way to agree.

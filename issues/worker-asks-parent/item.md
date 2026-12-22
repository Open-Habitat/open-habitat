---
created: 2026-11-14
updated: 2026-12-22
type: feature
status: testing
priority: normal
preparation: ready
lane: worker-ask
lane_seq: 1
---

# A path for a worker to ask its parent conversation a question

## Question (Jari 14.11.2026)

Should a worker have a way to ask its parent conversation a question while it
runs, instead of only ending its run with `success: false` and a decision in
`discussion_items`? Today the parent can message a live Pi worker
(`taskfleet run message`), but a worker cannot ask back, and a worker stuck
before its agent loop (`taskfleet-worker-trust-prompt`) is silent.

## Ideas to discuss (not decided)

- **A blocking ask as a command.** `taskfleet node ask --question … --default …
  --timeout 30m` run by the worker from its shell: works for any harness (Pi,
  Claude, Codex) because it is just a command that waits. The run raises a
  `question` attention that wakes the parent's `run wait`; the parent answers
  with `taskfleet run answer <run> …`; on timeout the worker continues with
  its stated default and records that it did.
- **A non-blocking note.** `taskfleet node note …` for "I changed X, the
  other worker may need to know": shown in the parent's check-ins and passed
  on by the parent with `run message` or the next brief.
- **Habitat.** The question appears on the worker's row in the Workers panel
  and wakes the parent conversation like a finished worker does; the person
  can answer there or let the parent agent answer.
- **Startup silence.** A worker with no agent activity N minutes after start
  is reported as stalled to the parent, so a hidden prompt cannot sit
  unnoticed.

Most of this belongs to Taskfleet; Habitat's part is showing and waking.

## Decisions

### 2026-11-14T12:58:25Z · @jari

Jari 14.11.2026: the question goes to the parent agent, which answers it and asks the person only when the person must answer. Design needed; benchmark how Raine's workmux implements worker-to-parent questions as possible architecture material.

### 2026-11-14T18:38:02Z · @jari

Jari 14.11.2026 (on agent-sets-rail-state): the agent's own rail control is only the section, Sinun vuorosi or Käynnissä, set with an open-habitat command; no agent text on the row.

### 2026-11-17T06:08:44Z · @jari

Jari 17.11.2026: a worker's question to its parent agent is behind the scenes. The person talks only to the main agent, which talks to the worker. The worker never interacts with the person directly: no worker question on the Workers panel, no person-answer path from the panel, no Habitat deadlines or safety-net section moves for worker questions. Waking: the agent decides itself whether to wake (e.g. by waiting on its worker); Habitat needs no special logic. What remains, if anything, is Taskfleet's own ask/answer between worker and parent; Habitat's parts of the 15.11. design are dropped.

### 2026-11-21T07:51:26Z · @jari

Jari 21.11.2026: the Taskfleet proposal (node ask / run answer, appendix of design.md) sounds good; start the implementation in Taskfleet now.

### 2026-12-22T12:30:35Z · @conductor

Jari 22.12.2026 (prototype round 1): Hiljainen. Habitat shows nothing of its own about a worker's questions; the agent tells the person when it wants to. Following the 17.11 decision and this choice: no Habitat row on timeout, the agent's own answers are read from the worker's final report, and the worker-sourced question text now shown on the Workers panel card, strip and open-questions list is removed; after escalation the agent writes its own open question. Next action: implement that removal.

## Comments

### 2026-12-22T12:47:49Z · @habitat-worker

Hiljainen is implemented. A worker’s Taskfleet question, escalation and deadline are not shown in Habitat’s Workers view, background row or Open questions. A worker may still show the ordinary “Waiting for the main agent” status; an ask does not create a request in Your turn. The daemon no longer sends `parent_ask`; the v1 schema still accepts the legacy optional field for compatibility. Taskfleet ask/answer and the parent agent’s `run wait` wake are unchanged. If a person needs to decide, the parent agent asks in its own words and can record its own open question.

To try on the test server: have the parent agent start a worker with one decision it can answer and another it must escalate. The first should stay out of the conversation UI; for the second, only the parent agent’s question should appear above the composer. Answer the agent and check that the worker continues. Also try leaving an ask to time out: Habitat should not add a timeout row. Only pilot verification remains for Hiljainen. Non-blocking worker notes and startup-stall detection were ideas, not part of this decision or implementation.

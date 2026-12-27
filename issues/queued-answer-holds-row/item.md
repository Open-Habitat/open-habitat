---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: testing
priority: normal
related: ['@question-row-while-working']
lane: unlaned
collision: [web/src/app/railNow.ts, internal/daemon/open_questions_linux.go]
preparation: ready
---

# A conversation stays under Your turn while the answer waits in the queue

The person answers an agent's last open question while the agent is working. The answer goes to the steering queue, and the conversation stays under Your turn although the person has nothing left to do there (maintainer, 27.12.2026, v0.1.26). It drops only when Pi takes the message, which can be minutes later during a long tool call.

`@question-row-while-working` (v0.2.0) does not cover this. Its `before_turn` only lowers questions older than the person's own message that *began* the running turn, and it deliberately ignores queued messages. An answer steered into a turn begun by a wake or worker is not covered either.

The daemon already knows the answer is waiting: `pendingReplies` in `internal/daemon/open_questions_linux.go` reads held replies, handoffs and both queues. The snapshot carries it as `pending_answer` only with the `open-question-pages` experiment on, and `web/src/app/railNow.ts` does not read it at all.

## Next action

Let the snapshot say per open question that an answer is on its way, also without the experiment (a fact, no answer text needed; old pages with the closed schema must not receive a new field, as with `before_turn`). `railNow` does not let such a question hold the row.

## Acceptance Criteria

- [x] When the last open question gets an answer that waits in the steering or follow-up queue, the row leaves Your turn at once and is under Running while the agent works, whoever began the turn.
- [x] With several open questions, the row stays under Your turn until each has an answer.
- [x] If the answer is withdrawn from the queue, refused or lost, the row returns to Your turn.
- [x] A clarifying question to the agent about its question does not count as an answer.
- [x] A new question raises the row at once. The phone's list, the bell and the counts follow the same rule, and no sound plays twice for the same question.

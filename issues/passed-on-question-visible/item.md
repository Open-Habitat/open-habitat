---
created: 2026-12-27
updated: 2026-12-28
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@escalated-ask-hides-live-waits']
lane: unlaned
preparation: ready
---

# Show the person a worker's question that was passed on to them

A worker had asked its parent agent something, and the agent had passed the question on with `taskfleet run escalate`. The conversation stood under *Your turn*, but nothing in it said that a decision was waited for or how to answer (maintainer, 27.12.2026): standing there would be right if one knew that one could answer.

`@escalated-ask-hides-live-waits` stops such a question from raising the row beside working workers. That leaves the other half: an agent that passes a question on without opening it in `open_questions` leaves the person unaware of it.

## Next action

Decide the smallest way that the person always sees such a question: for example the worker's row says that it waits for the person's decision, or Habitat's guidance and the reply of the escalation lead the agent to open the question. The row is under *Your turn* only when there is something visible to answer.

## Acceptance Criteria

- [x] A question passed on to the person can be seen and answered in the conversation.
- [x] The conversation does not stand under *Your turn* for a question that is shown nowhere.

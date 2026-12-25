---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: testing
priority: high
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01maq25f7ajys87p9q0c9w91mt/returned-answers-reach-wrong-question
---

# Several answers returned by Stop reach the wrong question

Second trial of the v0.1.27 candidate, 25.12.2026 (`1a552a543`). Older than that candidate.

Two questions are open, *the gate's colour* and *the mailbox's colour*, both White/Black. While the agent works, the person answers both, or answers one with a draft in the field, and presses Stop. The field then holds bare words ("Black / White") with nothing saying which question each answers. Sent again, the agent took them in the wrong order and recorded the opposite of what was chosen (once of two), or closed the other question (once of three).

One returned answer alone keeps its question since `stop-returned-answer-loses-question`, and so do the not-delivered cards of another tab.

## Next action

When the field cannot carry the ties as its one quote, let the returned text itself say what it answers: a Markdown quote of the question above each answer, in the order they were sent. No new protocol, no new stored data. The queue's row for a waiting answer shows the question too if that is as small.

## Acceptance Criteria

- [ ] Two returned answers, and an answer beside a draft or a plain message, come back so that both the person and the agent can see which question each answers.
- [ ] One returned answer works as before; nothing is sent twice.

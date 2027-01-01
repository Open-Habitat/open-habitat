---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: testing
priority: normal
preparation: ready
lane: unlaned
---

# A queued message is delivered but not acted on after an upgrade cuts the turn

## Description

Tried on a server upgraded from 0.7.0 with a real GPT model, 2027-01-02. A message waited in the queue while the agent worked, and the upgrade cut the turn. Afterwards the message was in the native history exactly once. The automatic continuation began a minute later, checked the work that had been cut, and ended without doing what the queued message asked. Nothing was lost or doubled, but the person's request stayed undone and nothing showed it.

One observation. Not settled: whether the model chose badly, or whether the order of the queued message and the continuation's instruction hides the message from it.

## Acceptance Criteria

- [ ] It is known, from the native history and what the model received, in which order the cut turn, the queued message and the continuation reached it.
- [ ] After a restart that cuts a turn, a message that waited is answered like any other, tried with two cheap models several times.

---
created: 2026-12-26
updated: 2026-12-26
type: bug
reporter: jari
status: in-progress
priority: normal
related: ['@proto-status-marks']
preparation: ready
lane: unlaned
---

# A conversation stays under Your turn while the agent does what the person just asked

An open question was waiting. The person wrote an ordinary message that did not quote the question, the agent began to work on it, and the row stayed under Your turn for the whole turn, until the agent closed the question itself (maintainer, 26.12.2026, v0.1.26).

In `web/src/app/railNow.ts` `openQuestion` holds the row under Your turn regardless of who is working. That is right while workers or a woken turn go on, but not when the person has just written: then the turn is the agent's.

## Next action

While a turn that the person's own message began is running, questions opened before that message do not hold the row; it is under Running. Find first whether the snapshot already tells when the person began the running turn before adding anything to the contract.

## Acceptance Criteria

- [x] The row is under Running during the person's own turn, and returns to Your turn when the turn ends with the question still open, without a new sound or notice for it.
- [x] A question asked during the running turn raises the row at once.
- [x] A turn begun by a wake, a worker or another agent does not lower the row; Ei nyt and Pi's own blocking questions work as before.
- [x] The row does not jump when the message is only queued or refused.
- [x] The question stays above the field all the time; the phone's list, the bell and the counts follow the same rule.

---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: testing
priority: normal
preparation: ready
lane: unlaned
---

# A Teams message waiting for approval expires after twelve hours

## Description

Found when reading the landed signature change. `prepareTeams` in `internal/msmcp/teams_linux.go` keeps an unanswered message for twelve hours. A person who answers the question after that presses *Allow* and the message is refused as if they had declined it. Nothing that waits for a person should expire by the clock; they come back hours later, often the next day. The five minutes after the answer are fine.

The 128 places are also taken by questions whose Pi has ended.

## Acceptance Criteria

- [x] A Teams message approved a day after the question is sent once, as shown.
- [x] A question whose Pi has ended gives its place back, and when all places are in use a new message takes the oldest unanswered one's place only if its Pi has ended; otherwise today's refusal stands.

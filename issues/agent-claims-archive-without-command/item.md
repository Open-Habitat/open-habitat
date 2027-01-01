---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: testing
priority: normal
preparation: ready
lane: unlaned
---

# An agent says that it archived the conversation without doing it

## Description

Tried with real cheap models, 2027-01-02. Asked in ordinary Finnish to do a small thing and then archive the conversation, the agent twice answered that it had archived it without running any command; the conversation stayed open. In English another model found the command. The command and its guards worked whenever it was called.

A new command that an agent does not know of is as good as missing. The environment guide that every agent reads does not mention archiving one's own conversation where the agent would meet it; the agent skill does, but it was not opened.

## Acceptance Criteria

- [ ] Asked in several ordinary wordings in Finnish and English, two cheap models archive the conversation with the command, or say plainly that they did not, in nearly every try.
- [ ] The guide grows by no more than a line or two, or something else in it gives way.

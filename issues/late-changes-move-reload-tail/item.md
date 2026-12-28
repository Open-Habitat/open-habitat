---
created: 2026-12-27
updated: 2026-12-28
type: bug
reporter: agent
status: testing
priority: low
related: ['@conversation-reload-tail-jump']
---

# Late Changes cards still move the end after a reload

## Description

`conversation-reload-tail-jump` waits a bounded time for the formatted text and the Changes rows before it shows a conversation's end. On the release candidate, when the Changes cards come later than that, the end of the last reply can still move: 147 px at 390 px width and 46 px at 1024 px, in a long conversation. The text stays readable, and a reader who was not at the end keeps their place.

## Next action

Reserve the row's room, or let it come in without moving the end one is reading, when its data is later than the wait.

## Acceptance Criteria

- [x] With the Changes data held back for several seconds, the last reply does not move when it comes.
- [x] The first paint is not slower.

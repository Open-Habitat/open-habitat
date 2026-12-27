---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: testing
priority: normal
lane: unlaned
preparation: ready
---

# A worker's passed-on question puts a working conversation under Your turn

A conversation had six workers running, each with a live wait, and stood under *Your turn* after a routine progress reply (maintainer, 27.12.2026, v0.2.0). It moved to *Running* only while the agent itself worked.

A seventh worker had asked its parent agent something, and the agent had passed the question on with `taskfleet run escalate`, with days to answer. `ownsLiveWakeWait` lets any worker that waits for its parent veto all the other waits, so that a new question is not hidden behind healthy work. An escalated one is no longer new to the agent, but it vetoed for as long as it stayed open.

## Next action

None: an escalated question neither holds the row nor vetoes other live waits. A question the agent has not handled still does. If only the escalated worker is left, the reply comes to *Your turn* as before.

## Acceptance Criteria

- [x] With another worker still working, the conversation stays under *Running* after a routine reply.
- [x] A question the agent has not passed on still brings the conversation up.

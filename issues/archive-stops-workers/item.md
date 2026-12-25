---
created: 2026-12-24
updated: 2026-12-25
type: improvement
status: testing
priority: normal
related: ['@conversation-owns-what-runs']
preparation: ready
lane: conversation-owns-what-runs
lane_seq: 30
blocked_by: ['@archive-stops-processes']
---

# Archiving stops the conversation's unfinished workers

Fifth slice of ADR 0052. Decided on 24 December: archiving a conversation without a successor stops its unfinished workers. The person is told first which, and the work stays in its branch and worktree. In a handoff workers move as before. When the workers' state cannot be read, the archive is refused with a way past it. First check that Taskfleet's cancel ends a worker and the runs it started.

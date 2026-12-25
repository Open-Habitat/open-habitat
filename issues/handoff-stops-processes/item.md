---
created: 2026-12-24
updated: 2026-12-25
type: improvement
status: testing
priority: normal
related: ['@conversation-owns-what-runs']
preparation: ready
lane: conversation-owns-what-runs
lane_seq: 20
blocked_by: ['@archive-stop-longer-grace']
---

# A handoff stops background processes with a list instead of refusing

Second slice of ADR 0052. Continuing a handoff refuses while any process runs, which a development server never ends. It asks once, naming the process, stops it, tells the successor its name, command and directory, and moves wakes with the workers. Starts after `archive-stops-processes`.

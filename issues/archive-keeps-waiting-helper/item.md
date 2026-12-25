---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: testing
priority: normal
related: ['@archive-stops-workers']
preparation: ready
lane: conversation-owns-what-runs
lane_seq: 35
---

# Archiving ends a named helper that only waits

`archive-stops-workers` ends named helpers for good, also one that waits between rounds with nothing running, and asks about it. ADR 0052 decided otherwise: a helper between rounds stays with the conversation and nothing of it runs, and a helper in the middle of a round has that round interrupted, not the helper ended. The implementation followed a mistake in its brief.

- [x] A helper between rounds is not named, not asked about and not touched. It is there again after Restore.
- [x] A helper in the middle of a round is named; agreeing interrupts the round (`taskfleet run interrupt`), proves that its worker ended, and keeps the helper, its session and its uncommitted work. The notice says that the round stopped.
- [x] A one-off worker is stopped as now.
- [x] The ADR, the agent guide's Helpers section and the texts say what happens.

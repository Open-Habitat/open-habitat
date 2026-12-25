---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: testing
priority: normal
related: ['@archive-stops-processes']
preparation: ready
lane: conversation-owns-what-runs
lane_seq: 15
---

# Archiving gives a stopping process one second only

Agreeing to stop a process while archiving gives it one second to end, because the archive holds the writer that other archives queue for. A development server or a build with its own children can need longer, and the person then reads that it did not stop although it is about to.

- [x] A process gets about ten seconds to end before the archive is refused, and a quick one still ends the archive at once.
- [x] Other conversations can be archived, created and renamed meanwhile without a wait or a refusal.
- [x] A refusal after stops says once that the conversation was not archived, and leads back to the conversation it concerns.
- [x] The question's heading asks (*Arkistoidaanko keskustelu?*) instead of repeating the button.

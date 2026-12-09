---
created: 2026-12-09
updated: 2026-12-09
type: bug
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-0812/slash-menu-slow
lane: unlaned
preparation: ready
---

# Typing / opens the command list slowly

## Description

Maintainer report 9.12.: after typing '/' in the composer the command list takes noticeably long to open. Expected: practically immediately. Measure where the time goes (fetching the command/skill list from the daemon on demand, Pi's command listing, rendering a long list) on a realistic account with many skills, and make the list open at once (for example from a list fetched in advance and refreshed in the background).

---
created: 2026-12-08
updated: 2026-12-08
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:conductor-0812/new-conversation-title-lingers
lane: unlaned
preparation: ready
closed: 2026-12-08
---

# A conversation started from the workspace front page stays 'Uusi keskustelu' too long

## Description

Maintainer report 8.12.: a new conversation started with the workspace front page's button keeps the placeholder title 'Uusi keskustelu' for a long time, although its proper title could be there right away (from the first message). Investigate where the title comes from (settled-history title generation, the first prompt, the rail/header title source), why it waits, and whether other start paths (sidebar, conversation link, agent-created conversations) behave the same.

---
created: 2026-12-08
updated: 2026-12-08
type: bug
reporter: conductor
status: open
priority: high
provenance: chat
source_ref: chat:conductor-0812/new-conversation-start-state
lane: unlaned
related: ['@new-conversation-title-lingers']
preparation: pending
---

# Root cause: freshly started conversations show a grey ring and 'Uusi keskustelu' while the agent already works

## Description

Maintainer report 8.12., recurring across many versions: a conversation started from a workspace's front-page button (here a workspace's own start button that launches a secretary agent) sits in the rail with a grey status ring and the placeholder title 'Uusi keskustelu', although the agent is already running its turn (observed: run_active true, events streaming, continuation 'unproven', event_loss true). The maintainer wants a clear explanation of what the grey ring means in this state and why it persists, and a root-cause or architectural fix rather than another symptom patch. Related: new-conversation-title-lingers (title part, fix in progress), rail-settled-stays-running, rail-state-change-visual.

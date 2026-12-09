---
created: 2026-12-09
updated: 2026-12-09
type: feature
reporter: conductor
status: done
priority: normal
provenance: chat
source_ref: chat:conductor-0912/agent-conversation-title-option
lane: unlaned
preparation: ready
closed: 2026-12-09
---

# Agent CLI cannot set a conversation's title

## Description

`open-habitat agent conversation create` and `update` have no title option, so conversations an agent starts for the person stay 'Uusi keskustelu' until the first reply names them. Expected: `--title` on create and update (validated like a manual rename; an explicit title is never replaced by generated naming).

## Resolution

### 2026-12-09T21:22:34Z · @issuectl

Implemented explicit titles for agent conversation create and update, reusing native manual naming and preserving the archive observation flow.

---
created: 2026-12-09
updated: 2026-12-10
type: feature
reporter: conductor
status: done
priority: normal
provenance: chat
source_ref: chat:conductor-0912/agent-silent-acknowledge
lane: unlaned
preparation: ready
closed: 2026-12-10
closed_by: worker
---

# Let the agent acknowledge a message silently when it has nothing to say

## Description

Maintainer 9.12., from multiplayer design: in a conversation with several people the agent does not always need to answer a message (for example one person writing to another). Today the agent tends to reply to every message because each one starts a turn. It needs a 'null' operation: it can end its turn by quietly acknowledging that it has nothing to add, without a visible reply. Investigate how Pi ends a turn without assistant text (a tool, a marker, an empty reply), what Habitat shows then (nothing, or a minimal mark that the agent read it), how the rail treats such a turn, and how the agent is told it may stay silent in multiplayer conversations.

## Decisions

### 2026-12-10T17:29:13Z · @jari

(via conductor) Jari 10.12.2026: implement directly, no prototype.

## Agent Runs

### 2026-12-10T18:05:08Z · @worker

Harvested the draft and preserved scripted Pi RPC and browser tests. Native owner checkpoint compatibility and the participant no-reply browser acceptance case block landing; see result.md.

## Resolution

### 2026-12-10T18:57:36Z · @worker

Landed: no_reply for shared conversations, with checkpoint-tolerant proof, no owner card, attention unchanged by silence. See result.md.

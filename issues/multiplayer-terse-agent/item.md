---
created: 2026-12-09
updated: 2026-12-09
type: improvement
reporter: conductor
status: done
priority: normal
provenance: chat
source_ref: chat:conductor-0912/multiplayer-terse-agent
lane: unlaned
preparation: ready
closed: 2026-12-09
commits:
- hash: 78092aed66959a3f7e7d3284394f6d0a6ff95fe5
  summary: Keep agent replies brief in shared conversations
---

# Agent guidance: be especially terse in multiplayer conversations

## Description

Maintainer 9.12.: in a multiplayer conversation the agent must be especially concise, because long agent output drowns out the people (also seen in the first live test). Give the agent an explicit instruction that applies only when other people are in the conversation: short answers, no recaps of what others already said, details only on request; together with the coming silent-acknowledge operation (agent-silent-acknowledge).

---
created: 2026-12-08
updated: 2026-12-24
type: task
reporter: conductor
status: done
priority: normal
provenance: chat
source_ref: chat:conductor-0812/antigravity-acp-fit
lane: unlaned
preparation: ready
closed: 2026-12-24
closed_by: audit
---

# Research: how well Antigravity's ACP interface fits Habitat

## Description

Maintainer question 8.12.: to what extent can Google's Antigravity CLI over ACP (agy acp) meet Habitat's needs, as the permitted route to use a Google AI subscription? Follows google-ai-subscription/research.md. Research only, no installation with real credentials.

## Comments

### 2026-12-08T14:51:40Z · @research-worker

Research deliverables: [fit matrix](research.md) and [verification and decisions for later review](result.md). This issue addresses technical fit, not deployment approval; a hosted personal-OAuth preview remains a separate maintainer decision.

## Resolution

### 2026-12-24T03:20:30Z · @audit

c9548af2c supplies the ACP fit matrix and limits; e081f0c01 and 119706bf7 subsequently implement the separate native conversation and sign-in route.

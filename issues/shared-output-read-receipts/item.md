---
created: 2026-12-17
updated: 2026-12-21
type: feature
status: open
priority: normal
provenance: chat
source_ref: taskfleet:01ma20evdv8s14k6ftkg70y7j3/follow-up:shared-output-read-receipts
originating_run: 01ma20evdv8s14k6ftkg70y7j3
originating_run_kind: spinoff
lane: shared-output-proto
preparation: pending
---

# Show who opened a shared output

## Description

Named shares from @share-within-server let an owner send a frozen output but give the owner no way to tell whether a recipient opened it. Add first-open receipts to the owner’s sharing menu and facts row. Tell recipients before opening that the owner can see that they did. Record a successful open, not a row appearing or an unused handoff, and keep receipts scoped to the granted copy and recipient. Never send read receipts to an agent or give a receipt any access authority. Add the new-share count on Outputs without using owner-visible receipts as authorization.

## Decisions

### 2026-12-21T20:38:04Z · @jari

Jari 21.12.2026: not decided whether to build this. Next action is a prototype round only (the four shared-output follow-ups together in one round); implementation waits for Jari's choice after seeing it.

## Comments

### 2026-12-21T21:19:34Z · @agent

Prototype round 1 is ready for Jari's choice: design-system/prototypes/rounds/2026-12-21-jaon-jatko-1/ (NOTES.md), covering the four shared-output follow-ups in one story. Recommendation: do not show opens to the owner yet; build only the recipient's own new mark and the Outputs count. Summary in issues/shared-output-lifecycle/result.md.

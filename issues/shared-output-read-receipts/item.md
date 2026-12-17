---
created: 2026-12-17
updated: 2026-12-17
type: feature
status: untriaged
priority: normal
provenance: chat
source_ref: taskfleet:01ma20evdv8s14k6ftkg70y7j3/follow-up:shared-output-read-receipts
originating_run: 01ma20evdv8s14k6ftkg70y7j3
originating_run_kind: spinoff
---

# Show who opened a shared output

## Description

Named shares from @share-within-server let an owner send a frozen output but give the owner no way to tell whether a recipient opened it. Add first-open receipts to the owner’s sharing menu and facts row. Tell recipients before opening that the owner can see that they did. Record a successful open, not a row appearing or an unused handoff, and keep receipts scoped to the granted copy and recipient. Never send read receipts to an agent or give a receipt any access authority. Add the new-share count on Outputs without using owner-visible receipts as authorization.

---
created: 2026-12-17
updated: 2026-12-21
type: feature
status: open
priority: normal
provenance: chat
source_ref: taskfleet:01ma20evdv8s14k6ftkg70y7j3/follow-up:shared-output-reach-and-administration
originating_run: 01ma20evdv8s14k6ftkg70y7j3
originating_run_kind: spinoff
lane: shared-output-proto
preparation: pending
---

# Manage wider sharing and expiry for outputs

## Description

The experimental flow in @share-within-server lets people share read-only outputs with named recipients. Complete the other internal level: Everyone on the server is available only under views.internal_sharing=server and includes people who join later. Add optional internal expiry (no default; independent of public links). In Settings › People and access, let administrators list and withdraw internal grants by level without giving them any way to open the shared content or obtain a public token. Show paused/expired levels accurately and verify switch-off, resumption and withdrawal separately from public publishing.

## Decisions

### 2026-12-21T20:38:04Z · @jari

Jari 21.12.2026: not decided whether to build this. Next action is a prototype round only (the four shared-output follow-ups together in one round); implementation waits for Jari's choice after seeing it.

## Comments

### 2026-12-21T21:19:34Z · @agent

Prototype round 1 is ready for Jari's choice: design-system/prototypes/rounds/2026-12-21-jaon-jatko-1/ (NOTES.md), covering the four shared-output follow-ups in one story. Recommendation: build the administrator's list and withdrawal; leave Everyone on the server and expiry until someone needs them. Summary in issues/shared-output-lifecycle/result.md.

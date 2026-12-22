---
created: 2026-12-17
updated: 2026-12-22
type: feature
status: deferred
priority: normal
provenance: chat
source_ref: taskfleet:01ma20evdv8s14k6ftkg70y7j3/follow-up:shared-output-responses
originating_run: 01ma20evdv8s14k6ftkg70y7j3
originating_run_kind: spinoff
lane: shared-output-proto
preparation: pending
---

# Let a reader approve or request changes to a shared output

## Description

A recipient using @share-within-server has to leave Habitat to give their approval. Add one response per recipient for the specific frozen copy: Approve or Request changes, with an optional short comment. Store it with the gateway grant, bind it to the shared digest, and never carry it to a new version. Show the response in the owner’s share control and as a human-visible notice on the originating conversation; forwarding it to the agent needs the owner’s explicit press. No threads, implicit conversation membership, or agent authority changes.

## Decisions

### 2026-12-21T20:38:04Z · @jari

Jari 21.12.2026: not decided whether to build this. Next action is a prototype round only (the four shared-output follow-ups together in one round); implementation waits for Jari's choice after seeing it.

### 2026-12-22T12:40:32Z · @conductor

Jari 22.12.2026 after prototype round 1: he does not believe approve/request-changes responses on a shared output can be made to work well as the comment path. Not built; deferred.

## Comments

### 2026-12-21T21:19:34Z · @agent

Prototype round 1 is ready for Jari's choice: design-system/prototypes/rounds/2026-12-21-jaon-jatko-1/ (NOTES.md), covering the four shared-output follow-ups in one story. Recommendation: build second, with the answer above the opened output (direction 2) and forwarding that fills the message field. Summary in issues/shared-output-lifecycle/result.md.

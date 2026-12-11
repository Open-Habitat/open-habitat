---
created: 2026-12-11
updated: 2026-12-11
type: feature
status: done
priority: normal
provenance: other
provenance_detail: worker found while building Kasvot
source_ref: taskfleet:01m9jap42vgx8x4s8v3wkvhdh1/rail-people-fact
originating_run: 01m9jap42vgx8x4s8v3wkvhdh1
originating_run_kind: spinoff
lane: status-marks
lane_seq: 3
preparation: ready
closed: 2026-12-11
closed_by: worker
---

# Rail rows of other shared conversations carry no people: a rail-wide members and presence fact

## Description

## Problem

The conversation row can show its people (the Kasvot treatment: initials at the row's end), but only for the conversation that is open in this tab. The browser reads a conversation's membership (`readMembers`) and who is present (`readOwnerShared`) per conversation, and only for the open one. The snapshot and the conversation list carry no per-row fact about other people, so every other shared conversation in the rail looks like a private one.

## What is needed

A bounded host fact for the rail, not a per-row read: for the owner's conversations, the members (subject, name, invited or joined) and who is present or typing now; presence lives only in the owner daemon's memory, so this is a host-side projection. The row model already takes the people (`publishRowPeople` in `web/src/components/rowPeople.ts`); only the source changes.

This crosses the contract and the daemon's authority, so it needs a recommendation before code.

## Decisions

### 2026-12-11T10:52:47Z · @conductor

11.12.: accepted as the missing half of Jari's Kasvot decision (faces on every multiplayer row, not just the open one). Bounded host projection, owner's own conversations only; no per-row polling.

## Resolution

### 2026-12-11T11:57:27Z · @worker

Landed: snapshot agents[].people plus members.changed (and presence.changed) feed every shared row; see result.md.

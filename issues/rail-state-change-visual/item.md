---
created: 2026-11-22
updated: 2026-12-09
type: improvement
reporter: jari
status: done
priority: normal
provenance: chat
source_ref: habitat:pi-current/2026-11-22-rail-state-change
lane: rail-state-change
lane_seq: 1
preparation: ready
closed: 2026-12-09
---

# Animate rail state changes with the experimental A Siirtyy treatment

## Description

Jari (22.11.2026): prototype different visual ways for the left rail to show that a conversation changed state (e.g. its turn ended and it moved to Sinun vuorosi, it started running, it failed), so the change is noticed without sound.

## Decisions

### 2026-11-23T05:43:12Z · @jari

Jari 23.11.2026: round 1 feels confusing; the 'uusi' tag is probably unnecessary. He wants rather some animation or similar to show the change. Next action: a riff round focused on motion (no 'uusi' tag as the main device).

### 2026-11-23T07:08:12Z · @jari

Jari 23.11.2026, round 2: A Siirtyy (the row slides into its new section) chosen, with round 2's reduced-motion still. Next action: implement as an experimental feature.

## Resolution

### 2026-12-09T20:07:13Z · @issuectl

Verified on a test installation 2026-12-04.

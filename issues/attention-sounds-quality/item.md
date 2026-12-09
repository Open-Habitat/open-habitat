---
created: 2026-11-28
updated: 2026-12-09
type: improvement
reporter: jari
status: done
priority: normal
provenance: chat
source_ref: chat:conductor-2711/sounds-quality
lane: sounds-quality
lane_seq: 1
preparation: ready
closed: 2026-12-09
---

# Attention sounds are not yet as good as a reference system sound (e.g. Apple Glass)

## Description

Jari 28.11.2026: feedback on Open Habitat's attention sounds: they are not yet
as good as Apple's basic "Glass" sound. Study the waveform and character of
such a reference sound against ours, find what is wrong with ours, and improve
them in a prototype round. (Key/navigation sounds, `key-sounds`, are not part
of this.)

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026: round 1 did not improve. Analyse the real macOS system sounds on one of the household's Macs (/System/Library/Sounds; measurements only, never copy or commit Apple audio), find what ours lack, and make a new round.

## Decisions

### 2026-11-29T19:14:03Z · @jari

(via conductor) Jari 29.11.2026 (round 2): the sounds are better now. Take direction A, Matala ja soiva, for all sounds and make it the default. Next: implementation.

## Resolution

### 2026-12-09T20:07:13Z · @issuectl

Verified on a test installation 2026-12-04.

---
created: 2026-11-29
updated: 2026-11-29
type: improvement
reporter: jari
status: testing
priority: normal
provenance: chat
source_ref: chat:conductor-2911/wake-chip
lane: wake-chip
lane_seq: 1
preparation: pending
---

# A pending wake shows as a chip above the composer, not a panel

## Description

The maintainer, 29.11.2026, looking at a conversation with a pending wake: the wake panel above the composer ("Herätys su 29.11. klo 22.22 · agentti asetti", the agent's note, *Muuta aikaa…* and *Peru herätys*) takes several lines and is in the way. There should be a way to show it as a chip, and in fact a chip should be the default: a small chip among the background-work chips above the composer (the strip where the files chip sits), which opens the time, the note and the actions on demand.

Prototype it first (a layout and behaviour change).

## Decisions

### 2026-11-29T19:14:03Z · @jari

(via conductor) Jari 29.11.2026 (round 1): Ponnahdus. The word Herätys need not show. A plain chip is enough until the wake (no countdown or highlight). Prototype several wakes: the chip shows the next time and some indication that there are more. Next: round 2.

### 2026-11-29T19:57:51Z · @jari

(via conductor) Jari 29.11.2026 (round 3): direction 1 Luku (+N). Next: implementation.

---
created: 2026-12-25
updated: 2026-12-25
type: feature
reporter: jari
status: done
priority: normal
provenance: chat
source_ref: conductor-2026-12-25/schedule-fallback
lane: schedule-fallback
lane_seq: 10
preparation: pending
closed: 2026-12-25
---

# A scheduled run has a fallback model

## Description

A scheduled run uses one model. When that model cannot be used at the time of the run (the subscription's allowance has run out, a sign-in has ended, the provider is down), the run is lost and the person finds out afterwards. The maintainer wants a scheduled run to have a fallback model.

First action: a prototype round with three directions. Two earlier rounds, `design-system/prototypes/rounds/2026-12-14-varamallit` and `2026-12-14-varamalli-asetuksissa`, explored fallback models for all work; no direction was chosen. This one is about scheduled runs only.

## Acceptance Criteria

- [x] Prototype round with three working directions and a recommendation
- [ ] The maintainer chooses a direction

## Decisions

### 2026-12-25T04:54:38Z · @conductor

The maintainer chose direction 1, Ajastuksessa: the fallback is chosen for each schedule, under its own model; no shared fallback. An allowance that runs out in the middle of a run is deliberately out of scope: that run fails as today.

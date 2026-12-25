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

### 2026-12-25T04:56:46Z · @conductor

The fallback is set on each schedule so that it can follow one policy that the person has stated in their own words to their agents. Habitat has no setting for the policy. The agent's guidance and the documentation encourage the person to define it exactly when a subscription's allowance may run out.

### 2026-12-25T04:57:02Z · @conductor

The policy also covers subscriptions that bill extra use past the allowance: there the provider refuses nothing and the fallback never starts. The person decides whether scheduled runs may use it, and turns it off or caps it at the provider if not.

### 2026-12-25T04:59:39Z · @conductor

Replaces the note on billed extra use: people know how their subscription is billed, so the guidance does not remind them as a rule. The agent can mention a model's billing when it matters to the choice at hand.

### 2026-12-25T07:16:32Z · @jari

(via conductor) 25.12.2026, after watching the three directions as a video: direction 1, the fallback is chosen on each schedule.

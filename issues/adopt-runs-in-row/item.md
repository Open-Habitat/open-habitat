---
created: 2026-12-13
updated: 2026-12-14
type: feature
reporter: jari
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-1213/adopt-runs-row
lane: worker-adoption
preparation: ready
---

# Adopt another conversation's runs into the bottom row

## Description

Jari (13.12.2026): when a conversation takes over runs that another conversation launched (a conductor continuing from a handoff, adopting runs by full id), those runs should show properly in the bottom row (the worker/spinoff pills row) of the conversation that now owns them.

Today the row is driven by Taskfleet's creator-session attribution, so adopted runs stay under the launching conversation and `taskfleet run list --creator-session current` is empty in the adopting one. Waiting on and answering the runs works by run id, so the adopting conversation is functionally in charge but cannot see them.

Wanted: an explicit adoption that moves (or additionally links) a run to the current conversation so the row shows it, and the old conversation stops claiming it. Likely needs a Taskfleet command or field (adopted-by session) plus the Habitat row reading it. Open: should the launching conversation keep showing it greyed out; what happens if both conversations wait on the same run (double answer to an ask).

## Decisions

### 2026-12-14T09:13:17Z · @maintainer

Plan only. Describe attribution, handover, visibility and pending questions before any implementation.

### 2026-12-14T11:57:09Z · @maintainer

Implement the selected Suoraan / Jatkumo (round 2, variant 3) as a default-off per-account experiment. The agent offers a prepared continuation at a natural boundary; the person starts it with one click. Continue in the same workspace with a fresh context. Keep the open panel, prior views and file offers grouped by origin, draft unsent and predecessor history accessible. Transfer active work and one-shot wakes safely before archive; never kill or replay a bound process. This replaces the original planning-only scope, not the policy against building general live-to-live Taskfleet ownership. Verify agent initiative separately from button behavior.

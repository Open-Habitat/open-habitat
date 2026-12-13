---
created: 2026-12-13
updated: 2026-12-13
type: improvement
reporter: conductor
status: done
priority: normal
provenance: chat
source_ref: chat:2026-12-13/bb-B01FE0-slow-call
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# A running tool card shows no elapsed time, so a slow call looks like a stall

## Description

A running tool card shows only "ajossa", with no elapsed time and no latest output, so a slow command looks the same as a stalled one; the "Agentti työskentelee" timer counts the whole turn, not the call. Seen in a maintainer recording (12.12.2026) where a publication script ran for a long time under load and the maintainer took it for a basic command hanging.

Proposal: show a per-call elapsed time on a running tool card (and optionally the latest output line), so a long call is distinguishable from a stall.

## Acceptance Criteria

- [x] A running call shows its own elapsed time, which survives a reload and freezes when the call completes.
- [x] The clock and its screen-reader announcement work in Finnish and English without announcing each tick.
- [x] Unit and browser tests cover the timing source, formatting and call lifecycle.

## Decisions

### 2026-12-13T04:33:13Z · @jari

(via conductor) 13.12.2026: add the per-call elapsed time now. The latest output line goes to a prototype round first; implemented only if the prototype is convincing.

### 2026-12-13T06:20:15Z · @jari

(via conductor) 13.12.2026: output-line round 1: direction 1 Rivi chosen, with conditions: the line is always present (no layout jump), also during thinking (show thinking there somehow), and it never grows to several lines. Round 2 riffs on this.

## Resolution

### 2026-12-13T05:03:15Z · @issuectl

Fixed: the tool card now uses the call’s server-side start and finish times. A host-backed browser spec verifies the running clock, reload and the frozen duration after completion. The latest output line remains outside this change.

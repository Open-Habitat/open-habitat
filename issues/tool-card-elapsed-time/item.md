---
created: 2026-12-13
updated: 2026-12-13
type: improvement
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:2026-12-13/bb-B01FE0-slow-call
lane: unlaned
preparation: ready
---

# A running tool card shows no elapsed time, so a slow call looks like a stall

## Description

A running tool card shows only "ajossa", with no elapsed time and no latest output, so a slow command looks the same as a stalled one; the "Agentti työskentelee" timer counts the whole turn, not the call. Seen in a maintainer recording (12.12.2026) where a publication script ran for a long time under load and the maintainer took it for a basic command hanging.

Proposal: show a per-call elapsed time on a running tool card (and optionally the latest output line), so a long call is distinguishable from a stall.

## Decisions

### 2026-12-13T04:33:13Z · @jari

(via conductor) 13.12.2026: add the per-call elapsed time now. The latest output line goes to a prototype round first; implemented only if the prototype is convincing.

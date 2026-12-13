---
created: 2026-12-13
updated: 2026-12-13
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:2026-12-13/bb-D2AEFF-background
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# 'Odottaa taustatyötä' does not say what the conversation waits for

## Description

Seen in a maintainer recording on v0.1.16 (13.12.2026): a conversation whose last turn had finished ("Vastaus valmis") was listed under "Käynnissä" with a running minute counter, and its header said "Odottaa taustatyötä", but nothing in the conversation said what it was waiting for. The person asked the agent "what is being waited for here?". The state was presumably a live background wait the agent had started (for example a process waiting on a worker), which keeps a conversation running by design, but the person cannot see that.

Expected: when a conversation is shown as waiting for background work, the person can see what it waits for (for example the worker's or helper's name, or the waiting command in plain words) and since when, from the header badge or the rail row, without asking the agent. If the wait has ended or is stale, the conversation leaves "Käynnissä".

## Acceptance Criteria

- [x] Header and rail identify live waits and their start time; wake-only conversations default to Quiet.
- [x] An ended process or waited run no longer holds the conversation in Running. Focused web, contract, daemon, and browser checks passed.

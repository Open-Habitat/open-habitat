---
created: 2026-12-09
updated: 2026-12-23
type: feature
reporter: conductor
status: done
priority: normal
provenance: maintainer
source_ref: research:snappy-actions-research/unit-b
closed: 2026-12-23
preparation: pending
---

# Prototype: archive and Undo feel immediate even while the helper check is pending

## Description

Unit B of issues/snappy-actions-research/research.md: prototype immediate row-local acknowledgment vs provisional removal on a freshly proved ordinary path, with slow empty reply vs named helpers/wakes, refusal, lost reply, Undo before acknowledgment, another tab restoring, and rapid consecutive archives.

## Decisions

### 2026-12-10T09:27:59Z · @jari

(via conductor) Jari 10.12.: direction 1 Heti. The row leaves immediately on archive. A helper or wake question does not block it; what the round shows is reported in the notice afterward. A pending wake is cancelled without asking, and the notice's Palauta brings the conversation and its wakes back. Implementation: archive-immediate.

## Comments

### 2026-12-21T21:21:38Z · @audit

Shipped; recommend closing the prototype. `aca010100` and `bdf32aff5` (v0.1.15) implement Heti from `arkistointi-heti-1`. `web/src/app/App.tsx` removes the row without waiting for the helper read, adds wake and helper details to the notice and requests wake restoration on notice Undo. A later archive replaces that Undo; ordinary restore is not the same. Keep verification with `archive-immediate` (testing).

### 2026-12-23T19:14:31Z · @conductor

Closed 23.12.2026: shipped or superseded, see the audit comment above.

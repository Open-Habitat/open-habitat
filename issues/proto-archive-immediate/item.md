---
created: 2026-12-09
updated: 2026-12-10
type: feature
reporter: conductor
status: open
priority: normal
provenance: maintainer
source_ref: research:snappy-actions-research/unit-b
lane: unlaned
preparation: ready
---

# Prototype: archive and Undo feel immediate even while the helper check is pending

## Description

Unit B of issues/snappy-actions-research/research.md: prototype immediate row-local acknowledgment vs provisional removal on a freshly proved ordinary path, with slow empty reply vs named helpers/wakes, refusal, lost reply, Undo before acknowledgment, another tab restoring, and rapid consecutive archives.

## Decisions

### 2026-12-10T09:27:59Z · @jari

(via conductor) Jari 10.12.: direction 1 Heti. The row leaves immediately on archive. A helper or wake question does not block it; what the round shows is reported in the notice afterward. A pending wake is cancelled without asking, and the notice's Palauta brings the conversation and its wakes back. Implementation: archive-immediate.

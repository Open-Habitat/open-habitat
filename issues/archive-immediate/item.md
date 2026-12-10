---
created: 2026-12-10
updated: 2026-12-10
type: improvement
reporter: jari
status: testing
priority: normal
provenance: maintainer
source_ref: chat:2026-12-10/archive-heti
lane: unlaned
---

# Archive is immediate: the row leaves at once, helpers and wakes are reported in the notice

## Description

Implements direction 1 Heti of proto-archive-immediate (round design-system/prototypes/rounds/2026-12-09-arkistointi-heti-1; result.md has the details). The maintainer chose it 10.12.2026. The row leaves under 100 ms. The helper check still runs, but afterward: its result (named helpers, a known wake) shows in the archive notice, which then waits for × instead of closing after 8 s. A wake is cancelled without a question, and the notice's Palauta restores the conversation and its wakes. Rapid archives replace the notice; keep the information findable. Refusal and lost reply behave as the round shows. Not experimental; the maintainer asked for this behaviour.

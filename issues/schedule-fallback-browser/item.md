---
created: 2026-12-25
updated: 2026-12-25
type: feature
reporter: jari
status: testing
priority: normal
related: ['@schedule-fallback-model']
preparation: ready
lane: schedule-fallback
lane_seq: 30
blocked_by: ['@schedule-fallback-server']
---

# Choose a schedule's fallback model and see when it was used

The browser half of @schedule-fallback-server, following direction 1 (Ajastuksessa) of the prototype round `2026-12-25-ajastusten-varamalli-1`.

- The schedule's page shows Model and Fallback rows, each with its own button that opens the shared model picker. The fallback can be cleared.
- The schedule's row names the fallback. A model billed by use says so.
- A run done with the fallback says so and why, on the row, on the page and in the list of runs. A run where neither model worked names both. A run that stopped in the middle fails as today; the prototype's run that changed models midway is not built.

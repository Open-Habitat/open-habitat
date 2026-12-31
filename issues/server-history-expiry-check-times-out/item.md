---
created: 2026-12-31
updated: 2026-12-31
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Observed while running the focused gateway tests
source_ref: taskfleet:01mb568dtxen0dpe35fharqhpz/observation:server-history-expiry-check-times-out
originating_run: 01mb568dtxen0dpe35fharqhpz
originating_run_kind: spinoff
---

# Server History expiry check intermittently times out

## Description

## Description

The gateway gate can report that stored Server History did not expire after collection was stopped and without another read. `TestSRHistoryMaintenanceExpiresWithoutReadsOrSampling` timed out at “day file expired without a read” on 3 of 24 repeats with the Server Resources and History source and tests from `0c2f7f4ae`, before the processor-warning change. This is synthetic test evidence, not a confirmed retention failure on a server.

Reproduce with `go test ./internal/gateway -run '^TestSRHistoryMaintenanceExpiresWithoutReadsOrSampling$' -count=24`. Determine whether the maintenance timer is waiting for another turn of the fake clock or really misses idle expiry. Keep the assertion that expiry happens without a new sample or API request.

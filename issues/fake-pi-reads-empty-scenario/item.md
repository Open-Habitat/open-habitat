---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: test
source_ref: taskfleet:01mamdm9y8a91tfxbwmmxraan0/gate:fake-pi-reads-empty-scenario
originating_run: 01mamdm9y8a91tfxbwmmxraan0
originating_run_kind: spinoff
closed: 2026-12-24
---

# A held fake Pi can read an empty scenario and end its turn

## Description

`web/tests/lab-turn-stages.spec.ts` "live turn keeps its interim reply and advances running output" failed once in a whole lab run: after the fixture moved to `pi-deltas`, the running command's row disappeared instead of showing its next output.

The browser host rewrites the scenario file in place, so it is empty for a moment. A held fake Pi reads that file every 50 ms, and an empty read ends the hold and finishes the command.

## Resolution

### 2026-12-24T20:37:21Z · @issuectl

Fixed and proven in result.md.

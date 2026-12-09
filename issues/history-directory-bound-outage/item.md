---
created: 2026-12-04
updated: 2026-12-09
type: bug
reporter: jari
status: fixed
priority: high
provenance: maintainer
lane: history-bound
lane_seq: 1
preparation: ready
closed: 2026-12-09
---

# History discovery fails for the whole account once ~/.pi/agent/sessions exceeds 512 directories

## Description

## Description

Pilot installation, 4.12.2026 (the maintainer saw it): every conversation in the rail showed as "Uusi keskustelu", history said "Historiaa ei saada", and `open-habitat agent conversation list` answered `agent_unavailable: daemon could not read native state`. The daemon logged only 503 `discovery_failed` for every history and spinoff request.

Cause: `nativeSessionsWith` in `internal/daemon/history_linux.go` returns "history directory bound" once `~/.pi/agent/sessions` holds more than 512 directories. Pi makes one directory per working directory, and every Taskfleet worker in a new worktree adds one, so an active account crosses the bound after a few hundred worker runs; the 513th directory took down reading the whole account. The same function has a 4096-file bound that would fail the same way. The log gives no reason. An operator moved 400 stale directories aside as a workaround; the bound will be reached again.

## Quick Test

With more sessions directories (and files) than the bounds, the rail, history and `agent conversation list` still work for recent conversations, the omission is visible as such rather than as an outage, and the log names the bound.

## Resolution

### 2026-12-09T20:07:13Z · @issuectl

Verified on a test installation 2026-12-04.

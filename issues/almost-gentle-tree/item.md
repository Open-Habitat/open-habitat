---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: duplicate
priority: normal
provenance: other
source_ref: taskfleet:01maj67h7cna8ce94d76mykvg5/catch-up-test-worker-env
originating_run: 01maj67h7cna8ce94d76mykvg5
originating_run_kind: spinoff
closed: 2026-12-23
duplicate_of: pi-companion-tests-inherit-taskfleet-router
---

# Daemon catch-up test fails when run from a Taskfleet worker

## Description

`TestProcessCatchUpLogic` in `internal/daemon` fails when the suite is run from a Taskfleet worker. The subtest "without Taskfleet installed no run exists, which is an empty inventory, not an unread one" (`internal/daemon/pi-device-test/catch-up.test.mjs`) empties `PATH` to stand for a host without Taskfleet, but a worker's environment also carries `OH_TASKFLEET_ROUTER`, which still names an installed router. `readSpinoffs` then answers `available: false` instead of `true`.

Reproduce: `OH_TASKFLEET_ROUTER=/any/path node --test pi-device-test/catch-up.test.mjs` in `internal/daemon` from a worker: 15 pass, 1 fails. With `env -i HOME="$HOME" PATH="$PATH"` all 16 pass.

Impact: every worker that runs the daemon package gets a red result after about 15 minutes that has nothing to do with its change.

Likely fix: the subtest owns `OH_TASKFLEET_ROUTER` as it owns `PATH`, the way the launch variables below it are already isolated.

## Comments

### 2026-12-23T21:17:36Z · @intake

Duplicate of pi-companion-tests-inherit-taskfleet-router

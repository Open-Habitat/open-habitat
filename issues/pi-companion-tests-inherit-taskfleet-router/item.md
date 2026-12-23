---
created: 2026-12-22
updated: 2026-12-23
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Reproduced on main while running Pi companion tests
source_ref: taskfleet:01maekykggjw1vfxt3enxrcjd0/test-failure:pi-companion-router-env
originating_run: 01maekykggjw1vfxt3enxrcjd0
originating_run_kind: spinoff
closed: 2026-12-23
---

# Pi companion tests inherit the live Taskfleet router

## Description

## Observed

On current main, running the Pi companion tests from a Habitat-launched Taskfleet worker made two tests fail: `without Taskfleet installed no run exists, which is an empty inventory, not an unread one` in `catch-up.test.mjs`, and `agent_before_settle: reminds once, not when covered, not on Taskfleet error or timeout` in `wait-reminder.test.mjs`.

Both fixtures manipulate `PATH` to simulate Taskfleet, but the companion prefers an inherited `OH_TASKFLEET_ROUTER` to `PATH`. The tests thus call the host router instead of their fixture. The suite passes with 199 tests after unsetting `OH_TASKFLEET_ROUTER` and `TASKFLEET_HOME` for the Node test process.

Make these tests own the router environment along with their fixture PATH, so running tests from a launched agent neither reads the live router nor reports false failures.

## Acceptance Criteria

- [x] The affected companion tests and the Go catch-up wrapper pass with an inherited router and state directory without using them.

## Comments

### 2026-12-22T10:44:31Z · @worker

The same catch-up assertion is also the only failure in the race-enabled daemon package run from a Habitat worker. Its Go wrapper, `TestProcessCatchUpLogic`, launches `catch-up.test.mjs` with the inherited router environment. This is the same fixture isolation problem, not a second product defect.

## Resolution

### 2026-12-23T21:16:31Z · @issuectl

The repaired fixture passed the focused verification; see result.md.

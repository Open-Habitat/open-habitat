---
created: 2026-12-01
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed daemon race-suite failure during remote-MCP refactor validation
source_ref: taskfleet:01m8sq9nbhbf8daxvwhqhsztw9/observed:archive-wake-stop-timeout
originating_run: 01m8sq9nbhbf8daxvwhqhsztw9
originating_run_kind: spinoff
lane: v0111-gate-fixes
lane_seq: 5
preparation: ready
closed: 2026-12-02
---

# Daemon archive-wake test times out waiting for archived Pi to stop

## Description

## Observed failure

The daemon race suite failed in `TestArchiveCancelsWakesUndoRestoresLaterRestoreTells` at `internal/daemon/scheduled_wake_linux_test.go:437`: `timed out: archived Pi stopped` (test elapsed 16.46 seconds). This prevents the package check from qualifying a change even when its affected integration package passes.

Command: `umask 077; timeout 1000 ./scripts/test-focused.sh --area go --go-package ./internal/daemon`.

Observed while testing the remote-MCP data-entry refactor based on `8c6a20af0`; that change touches only `internal/daemon/integrations/`, not the schedule/archive implementation or this test. The complete package run took 545 seconds and also reproduced the separately tracked schedule fixture races in @schedule-gate-test-race. An earlier complete package run did not report this archive timeout.

An immediate isolated retry passed in 1.185 seconds:

`GOFLAGS='-run=^TestArchiveCancelsWakesUndoRestoresLaterRestoreTells$' timeout 180 ./scripts/test-focused.sh --area go --go-package ./internal/daemon`

This is an observed suite-only timeout, not proof of a production archive failure or a diagnosed cause. Investigate fixture/process cleanup and scheduling under the complete daemon suite; do not merely increase the wait without establishing why the Pi stays alive. No independent baseline checkout reproduction was run.

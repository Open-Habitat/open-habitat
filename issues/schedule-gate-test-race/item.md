---
created: 2026-12-01
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: observed by a fix worker running the daemon race suite
source_ref: taskfleet:01m8sfjz8ct940h4xpynw4d70m/observed:schedule-gate-test-race
originating_run: 01m8sfjz8ct940h4xpynw4d70m
originating_run_kind: spinoff
lane: v0111-gate-fixes
lane_seq: 3
preparation: ready
closed: 2026-12-02
---

# Data race in TestScheduleAgentCommandsGateAndLimits (test writes c.site while schedule goroutine reads it)

## Description

# Data race in TestScheduleAgentCommandsGateAndLimits

`go test -race -count=20 -run TestScheduleAgentCommandsGateAndLimits ./internal/daemon`
fails intermittently on main (observed once in 20 runs, also in a full
`./scripts/test-focused.sh --area go --go-package ./internal/daemon` run).

The race detector reports a write at `internal/daemon/schedules_linux_test.go:227`
(`c.site = func() ...`, the test switching the administrator's switch off)
against a read of `c.site` in `scheduleGate()` (`internal/daemon/schedules_linux.go:505`)
from the controller's background `nextScheduleTimes` goroutine.

The test mutates a controller field while the daemon's own goroutine reads it
without synchronization. The product code does not reassign `c.site` at run
time, so this is a test defect, but it makes the daemon package's race run
flaky. Fix: set the site function through a synchronized fixture setter (or
under `c.mu` with the reader taking the same lock), or stop the schedule
goroutine before changing it.

## Comments

### 2026-12-01T19:41:56Z · @agent

The same schedule goroutine (scheduleGate via nextScheduleTimes) outlives TestScheduleAgentCommandsGateAndLimits and was also reported racing the package-level write in TestAgentSiteUntrustedFileIsUnavailable (internal/daemon/site_origin_linux_test.go:51), which passes alone (-race -count=3). The controller's schedule goroutine is apparently not stopped when its test ends.

### 2026-12-01T21:55:11Z · @agent

Recurred in the v0.1.11 release gate on e1593f85e (clean CCX43 VM, full race suite, run 01m8sq9jf84hsdf3n3xbtht778): TestScheduleAgentCommandsGateAndLimits (write schedules_linux_test.go:227 c.site vs read schedules_linux.go:505 in scheduleGate via nextScheduleTimes/reconcileWakes) and TestAgentSiteUntrustedFileIsUnavailable (write site_origin_linux_test.go:51 siteOriginPath vs read schedules_linux.go:507 from the same leftover schedule goroutine), failing the internal/daemon package. Same diagnosis as above. Note: the release cut's known-test-defects route only accepts browser-phase failures, so this race blocks a cut outright until fixed (or the cut learns Go test defects).

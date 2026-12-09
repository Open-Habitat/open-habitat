---
created: 2026-12-09
updated: 2026-12-10
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed in focused Go checks
source_ref: taskfleet:01m9cj11s4y3b8r9afeg089x3y/check:remote-mcp-registry-race
originating_run: 01m9cj11s4y3b8r9afeg089x3y
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-10
---

# Integration tests race a remote MCP registry change against a previous login goroutine

## Description

The race-enabled integration package run failed TestRemoteMCPEntryDrivesDerivedLists. The race detector saw that test mutate the remote MCP registry (remote_mcp_linux_test.go) while a background driveLogin goroutine from TestRemovalAfterCancelWaitsForThePass read it through recordRefusal, forgetRefusal, refusalName and remoteMCPOf. A late goroutine can therefore fail an unrelated package test. The tests and registry implementation were unchanged; verify the fixture waits for login completion or remove the mutable process-wide test registry.

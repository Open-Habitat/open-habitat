---
created: 2026-12-24
updated: 2026-12-24
type: task
status: testing
priority: normal
provenance: chat
source_ref: taskfleet:01mak546ja0vkwf1zvgf0mqvze/slice:fixtures
originating_run: 01mak546ja0vkwf1zvgf0mqvze
originating_run_kind: technical-decision
preparation: ready
related: ['@newest-release-and-doctor']
collision: [scripts/test-focused.sh, TESTING.md]
lane: newest-release
lane_seq: 1
---

# Report three upgrade regressions separately during v0.1.26 preparation

## Description

ADR 0053 · ½ day engineering time. See @newest-release-and-doctor.

A skipped fixture can look like a passing release rehearsal. Add an opt-in, advisory preparation check using the existing focused runner, not a change to the publishing path.

## Acceptance Criteria

- [ ] Before the v0.1.26 cut, give the release agent one documented invocation reporting selector, iron and Taskfleet results separately from the named-source pin check. No production code, package, manifest, automatic gate or new prerequisite.
- [ ] Exercise TestUpgradeNamedAddsOptionalBrowserRuntime, TestUpgradeIronMigrationOwnership, TestTaskfleetUpgradeReleasedProbes and TestTaskfleetUpgradeReleasedGates including nullable policy and receipt replies. Use synthetic state only, through scripts/test-focused.sh --area go under umask 077. Run distinct-UID coverage in an isolated disposable root fixture or report skipped, never elevate the host runner.
- [ ] Demonstrate pass, skipped/missing test and failure summaries with actionable rerun commands. Record the candidate result without reading installed homes or relaxing any current check.

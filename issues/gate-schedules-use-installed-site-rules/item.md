---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: release-gate
source_ref: taskfleet:01majhqbtfrx1yv3hepmypq2x7/gate-schedules-use-installed-site-rules
originating_run: 01majhqbtfrx1yv3hepmypq2x7
originating_run_kind: spinoff
closed: 2026-12-24
commits:
- hash: 4d7559b28f6f358509aa6cbf1a97332902a0a0a2
  summary: Provide synthetic site facts to schedule fixtures
---

# Schedule gate tests read the host’s site rules instead of test facts

## Description

On a clean Ubuntu release-gate VM at `e2d5e1e354fc462353c88b3a56ef10e034c4f714`, seven `web/tests/scheduled-runs.spec.ts` journeys expected a successful `/fixture/schedule` but received HTTP 409. Six `internal/daemon` tests also received `409 site_disabled`: `TestScheduleChangesUseNativeHistoryWithoutToolOutput`, `TestScheduleModelCheckpoints`, `TestScheduleWillNotSendOnSubstitutedPiModel`, `TestScheduleFiringMissedRunsAndFailures`, `TestScheduleRunStartsConversation`, and `TestScheduleInheritsWorkspaceModelAtLaunch`.

The fixture controller reads the real host rules when its `site` seam is nil. A VM with no `/opt/open-habitat` has no trusted parent directory for the operator file; this is correctly not the same as a missing leaf under trusted parents. The controller fails closed instead of getting synthetic schedule defaults. The old model-substitution fixture bug is distinct; this run refused to create a schedule before reaching model substitution.

Make the synthetic controller/harness provide its own schedule facts. Keep production trust and fail-closed behavior unchanged. Run the six Go cases with `-race` on a clean host and the browser spec with one worker. Keep the tests that explicitly cover disabled rules and admission rechecking.

## Resolution

### 2026-12-24T04:10:52Z · @issuectl

The shared synthetic controller declares its own site facts. The six race-tested Go cases and seven browser cases passed with empty /opt; the disabled-rule controls still passed.

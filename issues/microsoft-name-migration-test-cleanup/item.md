---
created: 2026-12-31
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Reproduced on the unchanged branch base in an isolated test run
source_ref: taskfleet:01mb54zy5mn1jjy2asj7jmzrnd/observed:microsoft-name-migration-test-cleanup
originating_run: 01mb54zy5mn1jjy2asj7jmzrnd
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: d2cefd8a0
  summary: 'test(integrations): join migration fixture sync before cleanup'
---

# Microsoft account migration test sometimes fails during fixture cleanup

## Description

## Description

`TestMicrosoftNameMigrationFinishesAnInterruptedRun` sometimes fails after its migration checks because the Go test cannot remove a fixture's temporary directory (`TempDir RemoveAll cleanup: ... directory not empty`). It was observed in the focused integration run, again in three isolated repetitions, and once in eight repetitions on unchanged source at `c6ca27dd4`.

Run `go test ./internal/daemon/integrations -run '^TestMicrosoftNameMigrationFinishesAnInterruptedRun$' -count=8` to repeat the focused probe. Check whether the catalog or a child started during alignment outlives the fixture, and make teardown wait for the fixture's work rather than retrying removal. No migration of an actual account failed; the observed effect is an intermittent false failure in the Go gate.

## Resolution

### 2027-01-02T00:06:17Z · @issuectl

Already fixed on main by d2cefd8a0, which joins each catalog sync supervisor before cleanup.

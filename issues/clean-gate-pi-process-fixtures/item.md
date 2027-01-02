---
created: 2026-12-30
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed while running the clean release gate on a disposable Linux VM
source_ref: taskfleet:01mb0wgkb6fnddhjcvzxdt32hj/clean-gate-pi-process-fixtures
originating_run: 01mb0wgkb6fnddhjcvzxdt32hj
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: c015b4697
  summary: 'test: align Pi release fixtures with credentials and process evidence'
---

# Clean release gate rejects stale Pi and process fixture expectations

## Description

The clean release gate on `3a6b37a7d2e4c948a7bb53dd0b3bdb61007455ba` stops in `dependencies` before any browser, Go or package checks. On a clean Linux checkout, prepare the pinned Pi dependencies with `scripts/prepare-pi-test-deps.sh --clean`, then run `node --test internal/daemon/pi-device-test/{models,process-extension}.test.mjs`.

Four expectations fail:

- The Claude bridge catalog/default-model fixture expects an empty `auth.json` after read-only model listing and settings selection. The pinned Pi storage now leaves the file absent until the first credential write. The regression guard should verify that catalog and default selection do not create or populate a credential store, without weakening the native credential-write tests.
- Two companion tests expect a command string in a mock process record to establish a live Taskfleet run identity. Wait discovery now requires evidence from a running owned process. Supply that evidence in a synthetic fixture or assert the unknown state when it is absent; keep the positive live-task coverage and the stale/restarted process checks.
- The resource identity response now includes `stop_key`. Assert the correct wire field for rows with and without a verified launch, while keeping the checks that no private name, command or path leaves the companion.

Keep the product behavior and the clean gate intact; repair the fixtures and require the complete Pi Node suite to pass before repeating the release gate.

## Resolution

### 2027-01-02T00:06:16Z · @issuectl

Already fixed on main by c015b4697, which aligns the credential, live-wait and stop-key fixtures.

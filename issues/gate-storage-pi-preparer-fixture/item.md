---
created: 2026-12-22
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01madaevp2v97b93btmgrdanwh/gate-storage-pi-preparer-fixture
originating_run: 01madaevp2v97b93btmgrdanwh
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: 86d77c1d5
  summary: 'test: stub the pi dependency preparer in the storage fixture'
---

# Gate storage fixture does not stage the Pi dependency preparer

## Description

The clean gate’s gate-storage step fails the synthetic shell cases before the checks they are meant to exercise. The real ci-local.sh now invokes scripts/prepare-pi-test-deps.sh, but the synthetic checkout made by scripts/test-gate-storage.py does not stage that script: bash exits 127, so the cleanup marker and browser failure receipt are absent. Update the synthetic fixture for the dependency-preparation step without weakening any storage or cleanup assertions. The release gate cannot waive this tooling failure.

## Resolution

### 2027-01-02T00:06:17Z · @issuectl

Already fixed on main by 86d77c1d5, which stages the Pi dependency preparer in the synthetic checkout.

---
created: 2026-12-17
updated: 2026-12-18
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Clean release packaging and contract gate logs
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/operations-package-fixtures
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
closed: 2026-12-18
commits:
- hash: d46e7e2c6
  summary: Supply the operator guide in release gate fixtures
---

# Release test fixtures lack the required operator guide

## Description

The `81f088995` clean gate verifies the real product package, but its `ui-reference` and `gate-storage` contract steps fail when their synthetic checkout is packaged. `test-ui-reference.py::test_package_regenerates_without_changing_checkout` reports `missing or empty docs/operations.md`. `test-gate-storage.py::test_successful_shell_cleans_before_recording_receipt` reports `cmp: docs/operations.md: No such file or directory`, and three other cases then see a falsely failed packaging phase.

Seed the synthetic input and the mock package output with the release-matched guide the real packager now requires. Keep the tests' reference regeneration, receipt, cleanup, and failure assertions; do not make the real guide optional or change installer behavior.

## Comments

### 2026-12-17T14:37:03Z · @codex

Reproduced from clean detached `81f0889952422a3471bd4c69ff59c72889c0683c`: `python3 scripts/test-ui-reference.py -v` exited 1 (3 cases, 1 failure: missing or empty `docs/operations.md`); `python3 scripts/test-gate-storage.py -v` exited 1 (12 cases, 4 failed assertions across 3 cases, 1 skip). The gate reported `cmp: docs/operations.md: No such file or directory`; the other three failed assertions expected packaging to have passed.

Cherry-picked only fixture commit `28a87b97f53b3a205d0d1fcc3a92accf170ed126` onto that exact baseline, yielding `bbe0ee539c6b1869a78fa973d271ce66943df87b` without later commits. Both suites exited 0 on the candidate and on the worker branch: 3 passed in UI reference; 11 passed and the opt-in real rootless Podman case skipped in gate storage. The full clean gate was not run and no release receipt was produced.

## Resolution

### 2026-12-18T06:05:12Z · @issuectl

Fixture-only repair shipped in v0.1.21. Synthetic checkout and package outputs supply the required guide without changing installer or package requirements. Both targeted suites passed (the opt-in Podman case skipped); the exact tagged tree passed the full clean gate on December 17, 2026.

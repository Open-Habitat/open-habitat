---
created: 2026-12-17
updated: 2026-12-17
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Clean release packaging and contract gate logs
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/operations-package-fixtures
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
---

# Release test fixtures lack the required operator guide

## Description

The `81f088995` clean gate verifies the real product package, but its `ui-reference` and `gate-storage` contract steps fail when their synthetic checkout is packaged. `test-ui-reference.py::test_package_regenerates_without_changing_checkout` reports `missing or empty docs/operations.md`. `test-gate-storage.py::test_successful_shell_cleans_before_recording_receipt` reports `cmp: docs/operations.md: No such file or directory`, and three other cases then see a falsely failed packaging phase.

Seed the synthetic input and the mock package output with the release-matched guide the real packager now requires. Keep the tests' reference regeneration, receipt, cleanup, and failure assertions; do not make the real guide optional or change installer behavior.

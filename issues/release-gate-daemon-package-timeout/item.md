---
created: 2026-12-17
updated: 2026-12-17
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Comparative timings from two clean AMD64 release-CI runs
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/gate-daemon-package-timeout
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
---

# Clean gate daemon suite exceeds its package timeout when the VM runs slowly

## Description

A clean AMD64 gate hit the package-wide 20 minute timeout in `internal/daemon` just two seconds into `TestGiveSiteKeyDecidesUnderTheLock`. The preceding gate on identical daemon source completed that package in 1068.3 seconds. On the slow VM several unrelated, passing tests took roughly twice as long: prompt attachment size 54.14 → 116.86 s, marks 37.71 → 77.07 s, native history client budget 19.92 → 43.03 s. Independently, both browser suites accumulated unrelated timing failures. The observed gate could not produce a valid passing receipt and is not eligible for a known test defect exception.

Find which part of the gate's CPU budget or time accounting allowed routine machine variability to exhaust the package allowance. Explain the cause with measured evidence and recommend a bounded repair that keeps timeout and production behavior checks; do not make a release from this receipt or relax individual product assertions to get green.

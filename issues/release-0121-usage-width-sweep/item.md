---
created: 2026-12-17
updated: 2026-12-17
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Clean Chromium browser ordinary test run
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/usage-settings-width-sweep
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
---

# Settings width sweep sometimes cannot open Usage after synthetic sign-in

## Description

On the 0.1.21 clean gate, `web/tests/settings-width-sweep.spec.ts:35` case `kaytto: narrowing settings never moves a value back beside its label` failed before geometry: after synthetic GitHub sign-in then direct navigation, `settings-section-kaytto` appeared twice hidden as an empty heading, then was absent for the rest of the five-second wait. The neighboring sections completed. Confirm whether the direct Usage route is lost for a real person or a synthetic setup/feature visibility race. Keep the width-sweep coverage.

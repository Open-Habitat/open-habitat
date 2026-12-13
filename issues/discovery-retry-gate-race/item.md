---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: fixed
priority: normal
provenance: release-gate
source_ref: taskfleet:01m9p4xxeay6yevswx59ae6rne/release-gate:discovery-retry-gate-race
originating_run: 01m9p4xxeay6yevswx59ae6rne
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# Discovery recovery gate times out when the Retry button vanishes

## Description

Observed in the clean release gate on `3d06e22032200a035954d65a2c7ecee70c5b6e0d`. Three focused reruns on the same host passed; the gate occurrence remains unexplained unless noted below.

In `web/tests/resilience-states.spec.ts:99` (`@resilience native discovery error retains previously verified content`), stale state and previously verified workspace content were visible. After the fixture restored discovery the manual Retry control became disabled and detached before Playwright could click it. Determine from the recovery state and requests whether automatic recovery correctly won the race or manual Retry became unavailable without recovery. Keep coverage that stale content remains visible and that reconnection clears the error; test an explicit manual retry under a fixture that keeps it actionable if that is the intended check.

Focused: `scripts/test-focused.sh --area browser --spec resilience-states.spec.ts --tag "native discovery error retains previously verified content"`.

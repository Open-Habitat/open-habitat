---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-schedules
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
blocked_by: ['@site-rules-experiments']
lane: site-rules
---

# Apply the site schedule limit to new activations and dispatch

## Description

Administrators without a scheduled_runs declaration need the same control as file-managed sites. Replace the daemon’s startup-only source with the effective scheduled_runs rule. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Normalize disabled to zero and enabled without a maximum to 20; accept limits 1–100. Lock declared rows and show exact non-preset values. Retire the duplicate site-origin limit once all readers use the snapshot.
- [ ] Off refuses activation and dispatch but preserves the list and lets running jobs finish. Lower caps prevent new activations above the limit, not deletion or arbitrary eviction. Leave one-off wakes alone.
- [ ] Test file and browser changes while a job is due, existing over-cap lists, cleanup while off, restart and restoration without duplicate dispatch.

## Comments

### 2026-12-24T03:20:31Z · @audit

abc1ba6e1 and e8cd10e3e read the current schedule rule and recheck saves. apply_generation_linux.go still emits scheduled_runs and site_origin_linux.go reads it. Retire the duplicate site-origin limit once all readers use the snapshot. Prove dispatch and activation across off, over-cap, restart and restore without touching one-off wakes.

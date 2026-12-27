---
created: 2026-12-27
updated: 2026-12-27
type: task
status: untriaged
priority: normal
provenance: other
provenance_detail: integration lab case reproduced on main
source_ref: taskfleet:01mavjscj6zpd6gthjstjjbe9f/desktop-activity-tooltip
originating_run: 01mavjscj6zpd6gthjstjjbe9f
originating_run_kind: spinoff
---

# Check the live desktop activity cue after ordinary explanations graduated

## Description

The four desktop width cases of `lab-desktop-header.spec.ts` fail on main at 806e9d9db waiting for the native `.ah-header-tip` on the activity control. It remains hidden while ordinary explanations manage hover. Establish which cue people are meant to receive and keep the coverage for prompt, unclipped activity help through the current presentation, rather than expecting the hidden tooltip.

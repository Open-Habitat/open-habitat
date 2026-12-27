---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: integration browser case reproduced on main
source_ref: taskfleet:01mavjscj6zpd6gthjstjjbe9f/workspace-action-ordinary-tip
originating_run: 01mavjscj6zpd6gthjstjjbe9f
originating_run_kind: spinoff
---

# Focused workspace-header actions do not show their help

## Description

Use Tab to activate keyboard focus in a workspace with the standard header, then move focus to its action buttons, including an action that is disabled. The help expected for the focused control does not become visible. Both widths and both languages in `lab-workspace-header-c2a.spec.ts` fail at the tooltip assertion on main at 806e9d9db. Confirm the intended ordinary explanation for these focusable targets, including the disabled reason, and test that cue.

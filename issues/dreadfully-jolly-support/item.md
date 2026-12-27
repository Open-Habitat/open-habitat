---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: integration browser case reproduced on main
source_ref: taskfleet:01mavjscj6zpd6gthjstjjbe9f/explain-schedule-writes
originating_run: 01mavjscj6zpd6gthjstjjbe9f
originating_run_kind: spinoff
---

# Explain mode saves a schedule model instead of only explaining the choice

## Description

Use a schedule whose inherited model is chat-only. Open its model chooser in Explain mode and select a usable model. The chooser closes; the browser sends `set_model` and the host accepts it. The user meant to inspect the choice, not to change how their future runs execute. Reproduced on main at 806e9d9db with the synthetic `scheduled-runs.spec.ts` case `a chat-only default pauses a run and a schedule-only model repairs it`. Keep the picker open and send no update until Explain mode ends.

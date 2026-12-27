---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: integration browser case reproduced on main
source_ref: taskfleet:01mavjscj6zpd6gthjstjjbe9f/idle-handoff-poll
originating_run: 01mavjscj6zpd6gthjstjjbe9f
originating_run_kind: spinoff
---

# An idle handoff read keeps polling a warm conversation

## Description

Open two ordinary conversations in one document and return to the first, with no handoff underway. The first handoff status read succeeds, but another one follows about 1.8 s later, unlike the bounded observation expected on a warm return. Reproduced on main at 806e9d9db in `browser-conversation.spec.ts`, case `warm controlled return reads neither status nor history`. The graduated handoff hook schedules another read unconditionally while mounted. Avoid recurring traffic on an idle return while preserving observation of a real handoff.

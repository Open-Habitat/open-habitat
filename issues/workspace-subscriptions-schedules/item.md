---
created: 2026-12-29
updated: 2026-12-29
type: feature
status: untriaged
priority: normal
provenance: other
provenance_detail: Implementation slice of accepted workspace subscription decision
source_ref: taskfleet:01mb015y0zyw1s84t1vaqzkxsd/subscription-slice:schedules
originating_run: 01mb015y0zyw1s84t1vaqzkxsd
originating_run_kind: spinoff
related: ['@subscription-per-workspace']
blocked_by: ['@workspace-subscriptions-helpers']
---

# Run fresh schedules under their assigned ChatGPT sign-in

## Description

Parent: @subscription-per-workspace. After @workspace-subscriptions-chat and @workspace-subscriptions-helpers. Same `workspace_subscriptions` experiment, off by default. Still refuse managed workers, unassigned clones, side answers, cross-payer handoffs, unproven helpers (including workspace icon inference), and old/unknown schedules or wakes. No Taskfleet dependency for these **daemon-owned** schedules; schedule actions that spawn or resume Taskfleet work wait for that gate.

## What to try

Create a fresh schedule under the displayed subscription; see that payer in the schedule and result, run once from the browser, then allow its own timer to run. After an identity or quota refusal, keep the prompt, pause with a reason, repair the exact sign-in and explicitly resume. After reassignment, reapprove with fresh native sessions and no inherited prompt, prior result or memory from the former payer; old jobs and outcomes remain readable. Do not silently resume after reload or backup restore. No other-subscription fallback. To keep this slice small, use one eligible model and withhold automatic fallback, continuing old chats, memory generation, cross-agent wakes and any delegated launch. A newly authorized schedule uses its own fresh context on each run.

## Boundary and files

`internal/daemon/{schedules,schedule_runs,schedule_change,schedule_attempt,schedule_model,schedule_fallback,schedule_continue,schedule_memory,scheduled_wake}_linux.go`, related runtime schedule helpers, `contracts/v1/{agent-schedule,agent-wake,schedule-memory}.schema.json`, `web/src/app/{SchedulesPage,ScheduleLines,ScheduleModelSetting}.tsx`, `web/src/app/schedules.ts` and `web/src/components/ScheduledWake.tsx`. Persist the same owner/checkout/revision binding before first execution and validate on timer, manual run, restoration and immediately before each dispatch (not just at save). Fence runnable jobs, queued deliveries and active runs before reassignment; if stop is uncertain don't commit the change. Approve only marked input from the new revision. Prevent existing default/personal workers or automatic helpers from receiving the scheduled turn as a side effect. Keep provider eligibility for unattended use a separate live gate.

## Proof

From the browser create A and B schedules with distinct synthetic request markers. Exercise timer and Run now, restore/restart, stuck/queued run, stale approval and reassignment during dispatch, default/fallback model pointing at B, and exhausted/reconnected A. Assert no user prompt, memory, or automatic title from A reaches B or vice versa, no fallback on refusal and no replay after repair. Assert old unmarked schedules, unassigned clones and worker actions fail through direct endpoints too; paused outcomes name only the recorded payer. Verify prior outcomes still show their original payer after changing the workspace.

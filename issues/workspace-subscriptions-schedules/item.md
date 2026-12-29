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

After @workspace-subscriptions-helpers, use `workspace-subscriptions` to allow fresh daemon-owned schedules under the shown sign-in. Personal schedules stay unchanged. Keep delegated launches, continuation of old chats, cross-agent wakes, inherited memory and automatic fallback out of this slice.

Check checkout, sign-in and revision at save, restore and dispatch. Stop affected work before reassignment. Expiry or quota keeps the prompt; repair that sign-in and resume explicitly. Reassignment needs fresh approval and input, not a replay of earlier prompts or memory. Keep earlier outcomes readable.

Check both synthetic accounts across timer, manual run, restart, reassignment, expiry and attempted overrides. There must be no calls on refused work and no regression of existing personal schedules. Qualify provider permission for unattended use separately.

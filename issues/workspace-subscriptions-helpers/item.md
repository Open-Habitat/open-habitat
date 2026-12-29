---
created: 2026-12-29
updated: 2026-12-29
type: feature
status: untriaged
priority: normal
provenance: other
provenance_detail: Implementation slice of accepted workspace subscription decision
source_ref: taskfleet:01mb015y0zyw1s84t1vaqzkxsd/subscription-slice:helpers
originating_run: 01mb015y0zyw1s84t1vaqzkxsd
originating_run_kind: spinoff
related: ['@subscription-per-workspace']
blocked_by: ['@workspace-subscriptions-chat']
---

# Show bound ChatGPT usage and run conversation helpers on the same sign-in

## Description

After @workspace-subscriptions-chat, use the same `workspace-subscriptions` experiment. Personal work stays as it is. Add measured usage for the selected sign-in, then allow its own recaps and automatic titles. Do not lift the other assigned-workspace refusals.

Show measured usage, time and reset when available, otherwise unknown. Scope results to the native sign-in and discard a stale sample. Verify assignment and provenance before using history; older history can be named by hand, not recapped. No fallback or automatic icon inference.

Use two synthetic accounts with distinct quota/reset readings and recap/title markers. Exercise late replies during workspace switches and repair, expiry, old history and restart. Refused work sends nothing; personal helpers still run normally.

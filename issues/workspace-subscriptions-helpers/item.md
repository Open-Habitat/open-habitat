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

Parent: @subscription-per-workspace. After @workspace-subscriptions-chat. Same `workspace_subscriptions` experiment, off by default. Keep the earlier refusals for schedules/wakes, workers and unassigned clones; a separate clone does not inherit even helper access. Side answers, sharing, general shell/extension tools, handoff and compaction remain refused, not smuggled in as helpers.

## What to try

Alternate between two newly bound chats: the name remains beside the field and the measured remaining allowance comes from that subscription only (behind the name on narrow screens). Show the measurement time and reset when available, otherwise unknown. A recap or automatic title requested for newly marked history uses the same payer; old/read-only history can still be manually named without AI, not recapped by inference. Where quota or identity is wrong, show the skipped reason and do not try a different provider, account or model path. No inference-based workspace icons in this slice. No spending-cap claim.

## Boundary and files

Connect `internal/daemon/{subscription_usage,conversation_name,conversation}_linux.go`, `background-model.mjs`, `recap-extension.mjs`, `internal/gateway/account_keys_linux.go`, the usage/recap contracts in `contracts/v1/`, and `web/src/app/subscriptionUsage.ts`, `web/src/components/SubscriptionUsage.tsx`, the composer and recap settings under `web/src/`. Split usage probe cache/flight/refusal by subscription ID and verified credential generation. Discard results from a changed generation before render or store; do not share the legacy account-level cache, return another payer's last reading, or trigger inference to estimate quota. Each recap/title passes the owner/revision fence before reading and dispatching; filter any automatic ranking before choosing a model, and recheck exact identity at each request. Require provenance for every input, including prior summaries, attachments, system memory and cached jobs, or refuse. No generated summaries cross to a new payer after repair or reassignment. Taskfleet remains wholly unsupported; its workers cannot borrow this helper authorization or consume these summaries to bypass admission.

## Proof

From the browser with synthetic A and B, use two distinct quota/reset readings and recap/title markers; trace refresh, probe and inference separately, assert A content never reaches B and vice versa. Hold an A response while switching workspace, changing assignment and repairing A; late results must not populate B or a new revision. Test expired A, unsupported model preference, old history, bogus provider identity, unknown usage, narrow/wide display and retries/restart. Press worker, schedule, side answer and unassigned-clone paths directly and from UI; zero outbound requests for refused work, including any title or icon on startup.

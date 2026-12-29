---
created: 2026-12-29
updated: 2026-12-29
type: feature
status: untriaged
priority: normal
provenance: other
provenance_detail: Implementation slice of accepted workspace subscription decision
source_ref: taskfleet:01mb015y0zyw1s84t1vaqzkxsd/subscription-slice:workers
originating_run: 01mb015y0zyw1s84t1vaqzkxsd
originating_run_kind: spinoff
related: ['@subscription-per-workspace']
blocked_by: ['@workspace-subscriptions-schedules']
---

# Launch managed Pi workers under their assigned ChatGPT sign-in

## Description

Parent: @subscription-per-workspace. After @workspace-subscriptions-chat and @workspace-subscriptions-schedules, and only after Taskfleet's checked launch/resume contract is released and pinned. See the parent result for the cross-repo proposal. Same `workspace_subscriptions` experiment, off by default. No unassigned clones, side answers, arbitrary shell reviews, unknown transports, old unbound runs or cross-payer helpers. Unimplemented worker paths must refuse (including detach, retry, child or resident if not covered); no fallback to another harness or default payer.

## What to try

From the browser in an assigned workspace, launch a supported Taskfleet Pi worker for that workspace (or a proved linked worktree), using a compatible profile. The run/result shows the same payer as the conversation even if the workspace is later reassigned. Stop/refusal names it and keeps prompts off any other account. Retry, resume, or spawn a child only once that path can enforce the same assignment through dispatch. Preserve old outcomes rather than migrate the worker's context. Legacy or incapable Taskfleet still refuses, not “try the usual profile.”

## Boundary and files

`internal/daemon/{worker_model,worker_model_claude,worker_refusal,taskfleet_owner_http,workspace_worktrees}_linux.go`, managed `internal/gateway/conversation_linux.go` routes, `contracts/v1/{agent-runs,taskfleet-owner-trial,spinoffs,spinoff-work}.schema.json`, `web/src/{app/TaskfleetOwnerTrial,app/SpinoffConversation,components/Spinoffs}.tsx`, and the pinned runtime/launcher. Bind the real target from the verified checkout/Git common directory and mark resume history; a profile can pick a compatible model, never a payer. Check at run admission, each launch and follow-up, and at pinned Pi's provider dispatch. Require a Taskfleet capability and durable parent binding; refuse mismatched native history, parent, target, settings or revision. Pass only private launch selection by the agreed local mechanism, never tokens or environment in Taskfleet state. Check the worker's pinned tool/resource allowlist as well as its arguments. Do not expose arbitrary subprocess, shell, extension, review or native MCP execution in the first worker path: a stock tool can find the legacy login independently of the checked runner. Allow mediated delegation only when separately covered; generic terminal software outside Habitat remains outside the promise. Reassignment must stop all participating consumers and descendants or be refused. No independent Claude or arbitrary profile transport, even if it has similar model names.

## Proof

From the browser launch A and B against two synthetic endpoints with distinct bearer/workspace pairs and worker brief markers, including a linked worktree outside the workspace root. Exercise supported child/grandchild, separate clone with same remote, forged/missing parent binding, path change, retries, detached/resident follow-up or deterministic refusal, restart, reassignment, old binary and profile override. Assert prompts, prep/review/helper requests and summaries go only to their bound account; forbidden paths cause zero outbound requests before reading or transmitting context. An expired A run cannot be revived with B's environment; an old completed record still shows A. Test the released cross-repo protocol together, not a mock accepting every launcher.

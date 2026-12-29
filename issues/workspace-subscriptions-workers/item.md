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

After @workspace-subscriptions-schedules and a released, tested Taskfleet binding contract, use `workspace-subscriptions` for checked Pi workers. Personal workers stay unchanged. Show the sign-in on the run and its result, even after reassignment. An unsupported launch, profile, retry, child or resident round refuses before sending work; no fallback.

Carry the verified checkout, payer, revision and parent binding through managed launch, delegation and dispatch. A profile can choose a model, not a payer. Reassignment must stop affected workers and descendants. Define and test exactly which worker tools inherit the same sign-in without implicitly starting another; voluntary out-of-Habitat commands remain outside this promise.

Test the released Taskfleet pin with two synthetic payers, a verified linked worktree, a separate clone, changed assignments, retries, old history and unsupported transports. Refused paths send nothing; existing personal workers still work.

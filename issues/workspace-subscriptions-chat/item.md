---
created: 2026-12-29
updated: 2026-12-29
type: feature
status: in-progress
priority: normal
provenance: other
provenance_detail: Implementation slice of accepted workspace subscription decision
source_ref: taskfleet:01mb015y0zyw1s84t1vaqzkxsd/subscription-slice:chat
originating_run: 01mb015y0zyw1s84t1vaqzkxsd
originating_run_kind: spinoff
related: ['@subscription-per-workspace']
---

# Work in a workspace on a second ChatGPT sign-in

## Description

[ADR 0058](../../docs/decisions/adr-0058-workspace-sign-in.md), prototype direction 2. In Settings → AI → Subscriptions, show the personal and added sign-ins with their workspace lists side by side. Adding a sign-in changes nothing about existing personal work. With two sign-ins, a new workspace or clone must ask once before any AI runs; personal is one press. A verified linked worktree follows its repository; a separate clone never inherits. Keep one off-by-default experiment, `workspace-subscriptions`, hidden until qualified with real sign-ins.

## What to try

Stop work before assigning. Old conversations stay readable but cannot continue or seed a new one. The new composer starts empty and shows the chosen name; behind it, usage is unknown. Assigned chats use pinned Pi and ordinary tools. A normal shell child sees that Pi directory, and clean private Claude and Codex configurations. A deliberate command running as the same Unix user can still read other credentials, change its environment or call another service. This is mistake prevention, not isolation.

Expiry, reconnect to the wrong payer, disconnection and quota never switch accounts. Keep the draft with its original conversation; retry only on a fresh press after repair of that sign-in. Refuse schedules, workers/helpers, recaps, auto titles, side answer, goal suggestions and guest sharing only where the assignment requires it. Any Habitat action copying text between conversations must check both sign-ins, including agent messages, prepared links and handoffs: different sign-ins refuse with a reason; the same sign-in can exchange messages. Old or unknown provenance cannot authorize transfer into new history.

## Boundary and proof

The daemon owns the verified checkout, payer and assignment revision, fences starts and verifies that affected work stopped before changing it. The pinned runtime checks the exact payer after refresh and before use. One private native store/lock per sign-in; leave the personal store alone. Keep real login and binding unavailable if payer verification or a safe rollback cannot be proved. Document how to take assigned work out of service before reverting to incapable software; an older binary ignoring a new flag is not a guard.

Start in `contracts/v1/`; generate both clients. Reads show only the authenticated person's labels, status, workspace choices and assignment revisions. Mutations check the expected revision, and reconnect repairs only the same verified principal and payer. Send/create must reject stale or unproven assignment provenance. No credentials in the wire contract.

Exercise browser → gateway → daemon → pinned Pi on loopback with two synthetic payers. Check A/B/A, A refresh while B works, expiry, wrong-account reconnect, a linked worktree and nested Pi/Claude/Codex. Cross-sign-in forwards must make zero provider calls to both live and stopped recipients; same-sign-in forwards work. Check old histories, new clone choice, drafts, scoped refusals, one-sign-in regression and rollback. Use the live qualification in the parent result before enabling real sign-ins.

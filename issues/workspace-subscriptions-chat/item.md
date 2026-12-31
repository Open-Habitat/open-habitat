---
created: 2026-12-29
updated: 2026-12-31
type: feature
status: testing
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

[ADR 0058](../../docs/decisions/adr-0058-workspace-sign-in.md), prototype direction 2. Settings → AI → Subscriptions puts the personal and added ChatGPT sign-ins together, side by side when there is room. Personal shows a workspace count and one move control; added sign-ins list their assigned workspaces. Adding a sign-in changes nothing about existing personal work. With two sign-ins, a new workspace or clone must ask once before any AI runs; personal is one press. A verified linked worktree follows its repository; a separate clone never inherits. List `workspace-subscriptions` as an off-by-default experiment on main for a test-server trial first.

## What to try

Stop work before assigning. Old conversations stay readable but cannot continue or seed a new one. The new composer starts empty and shows the chosen name; behind it, usage is unknown. Assigned chats use pinned Pi and ordinary tools. A normal shell child sees that Pi directory, and clean private Claude and Codex configurations. A deliberate command running as the same Unix user can still read other credentials, change its environment or call another service. This is mistake prevention, not isolation.

Expiry, quota and a failed reconnect never switch accounts or discard the draft. Refuse schedules, workers/helpers, recaps, automatic titles, side answers, goal suggestions and guest sharing in the assigned workspace. Habitat transfers text only between proven conversations on the same sign-in; a person can still send a draft prepared by a link.

## Boundary and proof

The daemon checks checkout and assignment revision before starts and changes. The second sign-in has its own native Pi directory. Pi handles login, refresh and inference; Habitat compares only Pi’s account ID on add or reconnect. No credentials in the browser contract. Downgrade is unsupported.

Exercise browser → gateway → daemon → pinned Pi on loopback. Check A/B/A, refresh while the other account works, expiry, wrong-account reconnect, a linked worktree and nested Pi/Claude/Codex. Cross-sign-in transfers make zero provider calls to live and stopped recipients; same-sign-in transfers work. Check old histories, new clone choice, drafts, scoped refusals and the one-sign-in path. Trial with two authorized real sign-ins before offering it in a release. If the live check is incomplete or fails, set `workspace-subscriptions` back to `landed: false` before cutting the next release.

## Decisions

### 2026-12-31T04:40:56Z · @conductor

31.12.2026: the maintainer has no second ChatGPT subscription, so the trial of this slice cannot be done now. Return landed to false before the next release; the trial is looked for with two Claude sign-ins instead (workspace-subscriptions-claude).

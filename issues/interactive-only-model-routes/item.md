---
created: 2026-12-12
updated: 2026-12-24
type: task
status: open
priority: normal
provenance: other
provenance_detail: Follow-up to the accepted AI provider registry decision
source_ref: taskfleet:01m9mzetdsj19me27whgp03evv/follow-up:interactive-only-model-routes
originating_run: 01m9mzetdsj19me27whgp03evv
originating_run_kind: spinoff
lane: unlaned
preparation: ready
commits:
- hash: 513b4f98c
  summary: Check Taskfleet worker and resident models before launch
---

# Model choice limits features: interactive-only plans and unattended work

## Description

Kimi Code and Qwen Token Plan are registered but not offered in AI Settings, onboarding or the model picker. Their `interactive_only` flag already excludes them from shared site keys and automated titles, icons and recaps. Scheduled runs and delegated workers can still inherit a Pi or workspace model default. Offering these plans before those paths respect the same restriction could spend an interactive-only subscription on background work.

Before showing either plan, enforce the restriction on both explicit and inherited model choices for schedules and workers. Test a direct conversation as well as an unattended run with the same Pi or workspace default. Keep the routes hidden until that boundary is verified; do not silently substitute a paid model. Verify the supported Qwen Team regions before offering its Singapore route.

## Decisions

### 2026-12-12T20:24:27Z · @jari

(via conductor) 12.12.2026: unfortunately scheduling does not work with these plans. Offer Kimi Code and Qwen Token Plan now like the other routes and accept for a while that scheduled runs and workers may use them against their terms. Then build a general capability: the chosen model can affect whether a feature (scheduled runs, workers, and the like) is available. Think the architecture through properly but keep it simple, and prototype how this is communicated to the person and how the agent learns that something is not possible. Cut: (1) expose-interactive-only-routes now; (2) a technical decision; (3) a prototype round; (4) implementation.

### 2026-12-13T04:17:31Z · @jari

(via conductor) 13.12.2026: prototype round 1 (2026-12-13-vain-keskusteluun-1): direction Seuraukset chosen. Next: the schedule dialog round.

### 2026-12-13T04:34:14Z · @jari

(via conductor) 13.12.2026: prototype round 2 (2026-12-13-vain-keskusteluun-2): direction Keskustelussa chosen. Next: round 3, the worker pill and the agent's message.

### 2026-12-13T04:47:15Z · @jari

(via conductor) 13.12.2026: prototype round 3: direction Viestissä chosen. Rounds are complete; ADR 0046 accepted with rounds 1–3 (Seuraukset, Keskustelussa, Viestissä). Start implementation in parts: (a) schedules, (b) Taskfleet pre-launch check, (c) background helpers, (d) browser marks and the agent's guidance.

## Part 3: prototype rounds

Round 1 (Settings › Tekoäly and the model picker) is in
`design-system/prototypes/rounds/2026-12-13-vain-keskusteluun-1/`; its
directions, recommendation (Seuraukset) and the question for Jari are in
[result.md](result.md). Round 2 (the schedule and its model) is in
`design-system/prototypes/rounds/2026-12-13-vain-keskusteluun-2/`, with
its two directions, recommendation (Keskustelussa) and question in
[result.md](result.md). Round 3 (the worker pill and the agent's message)
is in `design-system/prototypes/rounds/2026-12-13-vain-keskusteluun-3/`,
with its two directions, recommendation (Viestissä), a proposed cut of the
implementation and the question in [result.md](result.md). Preparation
stays pending until Jari chooses.

## Comments

### 2026-12-24T03:20:30Z · @audit

03e92e2dd, 8981afc71 and 4d62924a8 cover scheduling, worker admission and background helpers. 695e4fb43 now supplies the structured refusal facts. Complete part (d) through chat-only-browser-marks: conversation refusal, one-round alternatives, blocked helper mark and agent guidance; check one refusal per launch.

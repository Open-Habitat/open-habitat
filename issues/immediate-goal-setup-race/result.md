# Immediate goal setup: test defect

The unmodified setup passed three runs with gate seed `aa0746f9ab5f8351` and zero reply delay, but reproduced the same first-goal timeout in all three runs with CPU throttled 4× and up to 250 ms reply jitter. The failure snapshots still showed the workspace index. An instrumented click hit the intended workspace link and changed the URL; the file-only start-page request began only after the five-second assertion had already failed. The failure precedes goal preparation or launch.

## Decisions for later review

- Keep the real workspace click but assert its destination separately. Wait for the scoped landing goal in both tabs with the same bounded setup budget; neither tab is testing cold-render latency. Do not retry the click or weaken any first-turn assertion. This reproduction does not establish a missing goal after landing, nor does the synthetic throttle quantify live workspace performance.

Evidence: `/var/tmp/agent-keep/immediate-goal-setup-race/`.

Harvest logs: `/var/tmp/agent-keep/immediate-goal-setup-race/01m9egk4q4sr6kq8fw4qehsych/`.

## Verification

On the harvest branch based on `d3d8b8a82`, the lab spec passed 5/5 with the gate seed, no CPU throttling or reply jitter, and `OH_BROWSER_WORKERS=2`. The same check passed again after rebasing onto `2ecae4ea8`. The revised case also passed five gate-seed runs on the original worker branch. All three 4× CPU-throttled runs with 250 ms reply jitter reached and clicked the goal, but then hit the 110-second test limit while the header still showed the unnamed conversation placeholder. That later failure is tracked separately in @immediate-goal-title-under-load; the landing fix does not address it. The first-turn assertions and fixture were left unchanged.

# Immediate goal setup: test defect

The unmodified setup passed three runs with gate seed `aa0746f9ab5f8351` and zero reply delay, but reproduced the same first-goal timeout in all three runs with CPU throttled 4× and up to 250 ms reply jitter. The failure snapshots still showed the workspace index. An instrumented click hit the intended workspace link and changed the URL; the file-only start-page request began only after the five-second assertion had already failed. The failure precedes goal preparation or launch.

## Decisions for later review

- Keep the real workspace click but assert its destination separately. Wait for the scoped landing goal in both tabs with the same bounded setup budget; neither tab is testing cold-render latency. Do not retry the click or weaken any first-turn assertion. This reproduction does not establish a missing goal after landing, nor does the synthetic throttle quantify live workspace performance.

Evidence: `/var/tmp/agent-keep/immediate-goal-setup-race/`.

## Verification and blocker

The revised case passed five gate-seed runs. All three 4× CPU-throttled runs with 250 ms reply jitter reached and clicked the goal, but then hit the 110-second test limit while the header still showed the unnamed conversation placeholder. This later failure is not explained by the initial landing race; its cause remains unverified. The first-turn assertions and fixture were left unchanged. The issue remains open and the branch was not merged.

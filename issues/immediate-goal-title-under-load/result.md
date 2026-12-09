# Immediate goal title under throttle: test defect

With the companion workspace-landing wait applied, the old scenario still ran past its 110-second budget at 4× Chromium CPU throttle and up to 250 ms reply jitter (seed `aa0746f9ab5f8351`). The post-click probe found the configured title in the daemon snapshot and both rails by the first completed sample (38.8 s after clicking). The sender was still on the workspace at that sample; at 50.0 s its conversation heading showed the placeholder and the first turn had not started. The lab had advanced the journal by about 3,900 entries since the pre-click snapshot while running three unrelated synthetic streams. The probe adds work of its own, so these are observations of order, not a latency benchmark.

The same fixture and probe, applied without product changes to `eda20f5b2` from December 8, 2026, reproduced the timeout and the split between the already-named rails and the delayed heading. Removing the background streams and making the history hold explicit cleared the title assertion at 320 histories, but the reload still ran out of budget. With 32 histories the revised case passed both on the December 8 checkout and on the current product. This isolates a load-sensitive lab scenario, not a regression in publishing the title. It does not establish a performance bound or rule out slow browser rendering on a loaded installation.

## Decisions for later review

- Keep two tabs and an already-populated rail, but remove the unrelated streams and use 32 histories rather than 320. The case checks title and activity publication before the first native write, including after reload and deep-link navigation. Keeping the original load or extending the timeout would turn that ordering check into an uncalibrated throughput test.
- Keep one synthetic streaming delta, and hold the first write until explicit release or cancellation instead of producing a delta every 100 ms and releasing after 30 seconds. The browser test still checks the exact configured title, working marks in both tabs, and `run_active: true` with missing native history after reload. There is no product change or test-server try-list item.
- Self-review the regression assertions, fixture cancellation and final diff. The changes are confined to the synthetic lab; product sessions, contracts, daemon state and authorization are unchanged.

## Verification

After the companion setup patch landed, the revised case passed three Playwright repeats with one worker, 4× Chromium CPU throttle and up to 250 ms reply jitter. The focused web check passed all 2,476 tests. The browser check built and exercised the modified Go fixture; the focused Go runner does not accept `./test/browser-host` as a standalone package selection. No live installation was tested.

Evidence: `/var/tmp/agent-keep/immediate-goal-title-under-load/`.

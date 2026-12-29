# Result

Server state is built in, with no personal switch. Prior `server-resources` preferences and site experiment rules remain readable but do not enable or mask the page. The gateway checks the current administrator role before access and again before answering live readings, own work, Stop and its status, and history. An ordinary account does not get the place, page, warnings or requests. A denial clears the open administrator view. Stop still applies only to the owner's confirmed managed job; a dispatched job can settle privately after revocation, but its result is not returned to the former administrator. No cross-account work view was added.

The Server page replaces **Open btop**. Gateway, daemon and browser terminal code are back to their pre-shortcut shell and read-only worker behavior. The process/conversation chooser now uses the shared native control with equal text and arrow insets.

`server_history` defaults on and can be turned off in Rules. The hour is sampled in memory, and the day view reads minute summaries, warning changes and gaps from the private newline-delimited gateway file. History has no per-account or process data. A completed append is synced; startup retains complete lines after a torn write and imports a valid legacy file. A disk write failure does not stop live readings. The benchmark wrote **837,802 bytes per simulated 24 hours** of full machine summaries, including compaction, versus about 576 MB per day for the previous full-file replacement. That measures payload bytes written, not filesystem write amplification.

## Independent review

One reviewer, GPT-6 Astra (`7c3ec3b7b73e4f3195470d8e32f55fbc`, then `1a9bebe679e249479994377c8b4e17c8` on the same thread), reviewed the authorization boundary and history file. Confirmed and fixed: background history must not renew an idle login; a backwards clock change must not persist a future warning onset; a recovery checkpoint must neither seal a minute ahead of the sampler nor skip a transition that the sampler already timestamped. Focused race tests pass for each. Assessment receipt: `2026-12-29-llm-review-graduate-server-state`.

## Verification

- Focused Go checks passed with the race detector: administrator routes, live readings, own work and Stop, history recovery and legacy import, site rules, and the synthetic gateway fixtures. Ordinary terminal smoke tests passed. The history tests exercise role loss, idle expiry, a torn append, `ENOSPC` and restart.
- `scripts/test-web-fast.sh` passed (361 files, 3,209 tests). The generated UI reference and contracts are current; contract checks passed for 157 schemas and 255 fixtures. Japanese, Simplified Chinese and Traditional Chinese reported no missing or stale catalog entries.
- Chromium: 25 ordinary browser tests and 26 lab tests passed (the four opt-in Stop image cases were skipped). WebKit: all four rail and chooser cases passed. The chooser inset was checked in both engines at 1280 and 390 CSS pixels; the administrator and ordinary rails and the chooser were captured at device scale 2. After rebasing onto the continuing-schedules catalog change, the three-case browser smoke for retired choices, role loss and remaining Settings switches also passed.
- With `OH_CPU_THROTTLE=4` and up to 250 ms reply jitter, two repeats of the selected race-sensitive cases passed: 10 ordinary and 10 lab executions, including role loss, idle expiry, hidden own work, history transitions and a lost Stop reply.
- The pictures also revealed a separate phone heading wrap with a warning and Historia. It was filed unlaned as `server-state-phone-heading-wrap`, not changed here.

## Changelog

Server state is now built in for administrators. It shows live machine readings, history and your own work without an experiment switch. History is collected by default and can be turned off in Rules. The separate Open btop shortcut is gone.

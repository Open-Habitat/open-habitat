# Result

The regression was in the lab assertion, not in what the composer lets the person do. With the idle status reply lost, typing kept the draft and caret in place, and the composer refused to send. The disabled control can show Send instead of Steer: knowing the previous turn stopped is not the same as having fresh status for the next submission. No product behavior or copy changed.

## Cause

A path-limited `git bisect` over `74481f592..18fab68d3 -- web`, running only the affected case with one worker and no reply jitter, found `0abd738b8b74f5b18c8b9496ba9ca0e662aa6448` first bad. Its parent `c417a2fef` passed. With Agent can show places enabled for everyone, the daemon attempts a prompt lease even in this lab. The fake bridge does not answer the lease operations, so the daemon can wait for the lease to expire before finishing the prompt receipt, even though the synthetic turn already ended. A diagnostic run saw `pending` with `run_active: false` pass through before the intercepted `idle` reply; the parent showed `accepted` with `run_active: true` before that loss. Making the fake bridge explicitly decline lease staging at the first bad revision removed the steering-locator failure, but exposed the old counter counting background Show POSTs. The diagnostic fixture change was discarded.

The spec now checks the disabled Send control without assuming its mode, counts actual send, steer and follow-up requests through recovery, and waits for Send to be usable again. Keyboard-only insertions on either side of recovery check focus and caret without refocusing the field.

## Tests run

- `OH_BROWSER_WORKERS=1 scripts/test-focused.sh --area browser --spec lab-composer-area.spec.ts`: 10 passed, including the attachment-picker accessibility checks.
- Status-loss case, Playwright `--repeat-each 3` under the browser lock: 3 passed with one worker, `OH_CPU_THROTTLE=4`, `OH_REPLY_DELAY_MS=250`, and `OH_REPLY_SEED=composer-status-bisect`. No timeout scaling.
- `OH_WEB_WORKERS=2 scripts/test-web-fast.sh`: UI reference, Biome, type check and 3,238 Vitest tests passed.
- Whole browser suites left to the conductor. No installation touched.

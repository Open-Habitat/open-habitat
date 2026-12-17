# Investigation result

The release gate's saved error context showed the connection-loss banner, an active turn, a disabled send button, zero outbox entries and the second offline draft still in the field. The extracted context and logs survived, but the original browser trace and screenshots were not retained, so the exact failed request in that run could not be inspected.

A status refresh crossing the outage reproduces that symptom. A command notification starts a status read; the connection goes down and the read fails. The cached turn is still active, but the failed read marked its status lost and disabled the composer's outbox exception. Enter then refused the message without appending it. The next draft could overwrite the refused one. If the read was still pending when the person sent, the old code allowed the message to queue, which explains why this depends on timing.

A failed status read no longer blocks admission to the local outbox. The composer and enqueue path use the same eligibility check. The drain still requires fresh status before writing to the host, including when the overall connection has already recovered.

## Verification

- On release candidate `67e44c781`, the deterministic component test reproduced the zero-entry failure before the fix and passed afterward. It holds a status read until the outage begins, fails the read, submits two messages during an active turn, and verifies that both are stored in order and that restoring only the connection does not authorize a write.
- The failing case passed 20/20, and all five cases in `offline-outbox.spec.ts` then passed 20 times each (100/100), on the patched candidate with six workers pinned to four CPUs (Playwright 1.65.0, Chromium 158). The spec has no per-case renderer throttle. The assertions and deadlines were unchanged; tracing was off for these repeats, as in the repository stress runner.
- The failing case also passed 20/20 with six workers on four CPUs using the repository stress settings (4× renderer throttling, up to 250 ms reply jitter, and 4× default timeouts). This is separate from the repeat at unchanged release deadlines.
- All 37 neighboring browser cases passed: the composer language, geometry and prompt-recall specs, the long-pause composer, offline app shell, history-unavailable-busy and queued sends.
- The patched release candidate passed all 2,705 web unit and component tests. The production web build, TypeScript, and Biome on changed files passed.

An earlier local repeat with tracing enabled was stopped after timeouts in setup and later steps, not at the offline admission assertion. In one trace, admission succeeded but less than four seconds remained in the test after reconnection; the watchdog interrupted the drain after the first post. The passing repeats are focused evidence, not a clean release gate.

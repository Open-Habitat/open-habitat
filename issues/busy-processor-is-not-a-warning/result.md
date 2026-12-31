# Result

Processor use and processor wait are readings on Server, not reasons to warn. They no longer show an instruction beside the message field, add a dot or a spoken warning to navigation, or start or extend a memory/disk warning. The v1 replies and stored day-history format are unchanged. The new page reads old processor-wait entries as facts, without warning shading for a processor-only entry.

## Memory rule

Unchanged: two consecutive two-second samples strictly below **15%** available RAM raise the warning. It clears after **60 seconds** continuously above **20%**. The 15% was chosen as early headroom: the calibration recorded in ADR 0060 estimated roughly 15 minutes of lead time in the observed memory decline, versus roughly five from pressure alone. It is not a forecast or an out-of-memory threshold. Two samples reject a one-sample dip; the higher, sustained clear point avoids flicker.

The input is Linux `MemAvailable / MemTotal`, not `MemFree / MemTotal` or memory pressure. `MemAvailable` estimates what can be used without swapping, including memory Linux expects to reclaim. The sampler test keeps raw free RAM at 0.1% and available RAM at 50% without warning, even at 100% CPU pressure beyond the former five-minute threshold. Lowering available RAM then raises the memory warning on the second sample, and adding and removing reasons preserves its warning episode time.

## Verification

- Focused gateway race tests passed five repeats, including maximum CPU pressure with normal, low-memory and low-disk headroom, and reading a v0.5.0 day-history checkpoint.
- All 26 checked-in Server Playwright cases passed. The desktop, phone and old-history regression cases also passed with 4× Chromium CPU throttling and up to 140 ms of fixture reply jitter.
- A separate Chromium probe loaded the bundle built from the `v0.5.0` tag against the synthetic host. Switching the live reply from the old CPU reason to the new warning-free shape cleared the warning without replacing the document or losing the CPU use reading. This tests the loaded client at the wire boundary, not a live deployment.
- `OH_WEB_WORKERS=2 ./scripts/test-web-fast.sh` passed all 3,251 tests; the generated UI reference, language catalogs and Storybook build also passed. The first run's source-scan timeouts and the pre-existing history-expiry test flake were filed separately as @web-source-scans-time-out and @server-history-expiry-check-times-out.

## Changelog

- A busy processor no longer tells you to wait or shows a warning dot. Server still shows processor wait; low memory and disk warnings are unchanged.

# Result

**Product defect.** A browser-request result has the same shape as a browser-status result, so the turn card reads the saved command block to tell them apart. If Pi appends the final reply before that read reaches the daemon, the daemon can return `content_revision_gone`. The card treated that read as finished and did not try again when the conversation supplied a newer revision: the tool-call and result IDs had not changed. The shared block cache could also make a retry join the already pending read at the old revision. A failed request read hid the whole card, including any visits already present in the turn.

The card now tries again when its block revision candidates change. A successful immutable block stays cached; if an older pending read fails, the cache tries newly supplied revision candidates. The component regression shows that the card appears both when the first read fails before the new revision arrives and when the old read is still pending. Both cases failed on the original code.

The unmodified journey passed 10/10 on the main source tree without throttling or jitter, 10/10 with CPU 4× and 0–250 ms jitter, and 4/4 with the gate's seed and no jitter. The controlled regression reproduces the gate's missing-card symptom, but the original failure has no request trace to independently establish the VM's exact interleaving. The changes from `b3a20437d` to the baseline did not touch `web/` or the browser host fixture. Baseline, regression, and focused check logs are under `/var/tmp/agent-keep/gate-server-browser-missing-card/`.

## Decisions for later review

- Keep lazy reads and retry when newer revision evidence arrives rather than waiting until the turn settles or lengthening the assertion timeout. An agent's request must be available during a running turn.
- Keep successful blocks across revisions, but let a pending read fall back to new candidates. Clearing all cached blocks on every history append would cause unnecessary reads.

Focused self-review covered revision order, reuse and eviction of cache entries, and the unchanged owner/participant read boundary. The fix is client-side read recovery; it does not change sessions, daemon state, authorization or the wire contract.

# Investigation

Left open; no archive/restore defect was reproduced and no fix is claimed.

At `109f4751f` (runnable code unchanged from `3ac75ab86`), the reported keyboard archive → notice restore → opened-conversation refusal journey passed 30/30 under Chromium CPU throttling ×4, 0–250 ms reply jitter and two browser workers. Runtime: 3.3 minutes.

From `web/`, with umask 077, private scratch TMPDIR and the shared scratch lease:

```
OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_BROWSER_WORKERS=2 \
  timeout 1800 python3 ../scripts/browser-suite-lock.py --label wave3-archive -- \
  npx playwright test tests/rail-archive.spec.ts \
  --grep 'archives from its row on hover' --repeat-each 30
```

Log: `/var/tmp/agent-keep/gate-flakes-wave3/archive-before.log`.

`App.tsx` intentionally displays restore optimistically; `MutationLayer` queues the inverse write behind an archive still in flight. Consequently seeing the row is not itself a server receipt, but that does not establish why it disappeared in the reported run. Waiting for the receipt in this journey would stop exercising fast undo while potentially hiding a product failure. The passing run supplied no evidence that justifies that change.

## Decisions for later review

Keep the issue open and retain its fast-undo coverage. A failing trace needs to distinguish restore refusal, obsolete host observation, and a second archive actually dispatched by the final click. No product facts were changed.

Focused self-review: evidence-only change; synthetic host-backed checks do not qualify a live installation or isolation.

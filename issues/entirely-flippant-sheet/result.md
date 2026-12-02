# Investigation result

Left open: no failure reproduced on `a57cc3a10`, and no product or spec change
was made. The existing regression forces the archive refusal and throttles
Chromium to 20x during the navigation/refusal race. The current notice is scoped
to the destination route; this alone does not explain the reported later gate
failure.

## Evidence

From `web/`, with umask 077, leased scratch and a parallel CPU hog:

```
OH_BROWSER_WORKERS=2 OH_PORT_BASE=16400 OH_REPLY_DELAY_MS=250 \
npx playwright test tests/archive-uncertain-refusal.spec.ts --repeat-each=10
```

10/10 passed (1.1 min), including visibility in the destination workspace,
persistence and removal on later client-side navigation. The spec's explicit
20x CPU throttle and 15-second notice assertion remained unchanged. Batch
bound: 480 seconds; hog bound: 470 seconds. Synthetic host-backed evidence,
not live-server acceptance. Log:
`/var/tmp/agent-keep/gate-flakes-wave-2/archive-before.log`.

## Decisions for later review

Preserve the refusal regression and leave the issue open rather than infer a
fix from isolated passes or enlarge the timeout. Focused evidence-only
self-review; no runnable changes.

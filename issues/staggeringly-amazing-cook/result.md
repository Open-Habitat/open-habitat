# Investigation

Left open: the released turn did not remain working in this run, and no fix is claimed.

At `c08c9dace` (runnable code unchanged from `3ac75ab86`), the question → queued steer → refused steer → release → archive case passed 20/20 with two workers, Chromium CPU throttling ×4 and 0–250 ms reply jitter. Playwright runtime: 5.2 minutes; the wrapper also waited for the shared browser lock.

From `web/`, with umask 077, private scratch TMPDIR and the shared scratch lease:

```
OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_BROWSER_WORKERS=2 \
  timeout 1800 python3 ../scripts/browser-suite-lock.py --label wave3-settlement -- \
  npx playwright test tests/next-waiting-row.spec.ts \
  --grep 'question, failed send and archive' --repeat-each 20
```

Log: `/var/tmp/agent-keep/gate-flakes-wave3/settlement-before.log`.

The fixture checks the mode every 50 ms during the hold. A later accepted steer alone does not explain an indefinite Stop: once `ready` remains set, subsequent synthetic turns also complete. The case does not explicitly await the refused steer response before unrouting, but none of these runs demonstrated that the request escaped the route, or that such an escape caused the reported persistent working state. Increasing the settlement timeout would conceal that distinction rather than resolve it.

## Decisions for later review

Keep the original issue open. Preserve the failing host log and trace in the next occurrence so that host settlement can be compared with the last browser status response and journal event. No timeout or product-state change was made on speculation.

Focused self-review: evidence-only change; the passing synthetic cases are not proof that the original failure is fixed.

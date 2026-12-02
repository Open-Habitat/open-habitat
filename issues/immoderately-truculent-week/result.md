# Investigation

Left open: the reported missing Quiet row was not reproduced, and no fix is claimed.

At base `3ac75ab86`, the composer-shortcuts case passed 10/10 with two browser workers, Chromium CPU throttling ×4 and 0–250 ms reply jitter. A temporary route delaying each send request by two seconds also passed 3/3 with the same load settings. That instrumentation was removed.

The initial hypothesis was that Ei nyt dismissed the empty conversation rather than the later reply: `railNow.ts` deliberately scopes dismissal to `last_reply.id`. The delayed-send experiment did not demonstrate that ordering. Changing setup on this hypothesis alone would not establish the reported cause, so no runnable code changed.

Commands used, from `web/`, with a private scratch TMPDIR and the shared scratch lease:

```
OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_BROWSER_WORKERS=2 \
  timeout 1800 python3 ../scripts/browser-suite-lock.py --label wave3-baseline -- \
  npx playwright test tests/next-waiting-row.spec.ts \
  --grep 'composer shortcuts' --repeat-each 10
```

The delayed-send experiment used the same command with `--repeat-each 3` and a 900-second outer bound. Logs: `/var/tmp/agent-keep/gate-flakes-wave3/quiet-before.log` and `quiet-ordered-before.log`. This is synthetic host-backed evidence, not live-host verification.

## Decisions for later review

Keep the issue open rather than add an unproven wait or increase its timeout. A failing trace with the turn-mark request and the corresponding reply identity is still needed.

Focused self-review: evidence-only change; no product, session or authorization changes.

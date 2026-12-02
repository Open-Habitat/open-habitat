# Investigation result

Left open: the reported short-viewport failure did not reproduce on `a198f22df`.
No product placement logic, geometry requirement or timeout was changed.

## Evidence

From `web/`, with umask 077 and a leased private scratch TMPDIR:

```
OH_BROWSER_WORKERS=2 OH_LAB_WORKERS=2 OH_PORT_BASE=16400 \
OH_REPLY_DELAY_MS=250 OH_CPU_THROTTLE=4 \
npx playwright test --config playwright.lab.config.ts \
  tests/lab-explain-mode.spec.ts --grep 'a long preview' --repeat-each=5
```

All 20 cases passed (1.4 min): five repeats of both widths and both languages,
including the reported 390 px English case, at the existing five-second poll
budget. Each case also passed axe in light, dark and contrast themes. One
parallel CPU hog ran with a 470-second timeout; the batch had a 480-second
limit. Log: `/var/tmp/agent-keep/gate-flakes-wave-2/explain-before.log`.

The card is height-bounded by CSS and its pinned placement is re-clamped on
viewport resize. The existing test polls for the final bounding rectangle.
No observed failing rectangle or ordering explains the historical occurrence,
so these passes are not evidence that the issue is fixed. Evidence is synthetic
host-backed Chromium, not a physical phone or live installation.

## Decisions for later review

Keep the issue open and preserve the original predicate and budget. Increasing
the budget without reproducing the failure would only hide its cause.
Review level: evidence-only self-review; no runnable changes.

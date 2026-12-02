# Investigation

Left open: no missing focus outline was reproduced, and no product or test change is claimed.

At `9283afe96` (runnable code unchanged from `3ac75ab86`), the complete light/dark/contrast × selected/unselected × rest/hover/focus case passed 20/20 with two workers, Chromium CPU throttling ×4, 0–250 ms reply jitter, and the reported seed `52b6027fbc98b0ed`. Runtime: 1.9 minutes.

From `web/`, with umask 077, private scratch TMPDIR and the shared scratch lease:

```
OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=52b6027fbc98b0ed \
OH_BROWSER_WORKERS=2 timeout 1800 \
  python3 ../scripts/browser-suite-lock.py --label wave3-focus -- \
  npx playwright test tests/rail-archive.spec.ts \
  --grep 'rail titles have no field outline' --repeat-each 20
```

Log: `/var/tmp/agent-keep/gate-flakes-wave3/focus-before.log`.

The row's outline is deliberately conditional on its link matching `:focus-visible` (`QuietSection.css`). The case establishes keyboard modality with Tab and then focuses the link. Neither a detached link nor a loss of keyboard modality was observed. Retrying focus inside the assertion could hide a genuine focus loss, so no such retry was added.

## Decisions for later review

Keep the issue open. A failing trace should capture `document.activeElement`, the link's connectivity and `:focus-visible` match when the outline disappears; a passing isolated case cannot choose between the proposed causes.

Focused self-review: evidence-only change. The synthetic browser run establishes neither live-host behavior nor cross-browser keyboard behavior.

# Investigation result

Left open: the reported failure did not reproduce on
`7b1c68304` (product code unchanged from `5ace1d719`). No layout assertion or
product CSS was weakened or changed.

## Evidence

- `umask 077; OH_BROWSER_WORKERS=2 OH_PORT_BASE=16400
  ./scripts/test-focused.sh --area browser --spec browser-shell.spec.ts
  --tag 'a long draft scrolls'`: 1/1 passed (19.9 s).
- Named-spec Playwright repetition from `web/`:
  `OH_BROWSER_WORKERS=2 OH_PORT_BASE=16400 OH_REPLY_DELAY_MS=250
  OH_CPU_THROTTLE=4 npx playwright test tests/browser-shell.spec.ts
  --grep 'a long draft scrolls' --repeat-each=10`: 10/10 passed (1.2 min),
  with one parallel CPU hog. The enclosing run was limited to 240 seconds,
  the hog to 230 seconds, with a leased private scratch TMPDIR.
- Both desktop panel sizes, closed panel and phone layout passed the existing
  non-overflow/share assertions. This is synthetic host-backed evidence only.
- Logs: `/var/tmp/agent-keep/gate-flakes-wave-2/long-before.log` and
  `/var/tmp/agent-keep/gate-flakes-wave-2/long-repeat.log`.

The current composer field cap is based on available room and is reduced when
the terminal opens. The existing assertion already retries the layout. Neither
passing repetitions nor that implementation identifies the historical cause;
there is not enough evidence to declare this fixed.

## Decisions for later review

Keep the issue open and move to the next lane item, rather than enlarge timeouts
or alter the intended conversation/composer share without a failing case.
Review level: evidence-only self-review; no runnable changes.

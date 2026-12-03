# Investigation result

Closed as `cannot-reproduce`. On current main (`90d5c40d5`) the case
"a long draft scrolls inside the composer and leaves the conversation its
share" passes with the issue's exact command, three runs out of three. This
was the second reproduction attempt without a failure: the earlier one on
`7b1c68304` passed 1/1, and passed 10/10 under 4x CPU throttle with a
parallel CPU hog. No product CSS, layout code or assertion was changed.

## Evidence

- `umask 077; OH_BROWSER_WORKERS=2 OH_PORT_BASE=15400
  ./scripts/test-focused.sh --area browser --spec browser-shell.spec.ts
  --tag 'a long draft scrolls'`, after `npm ci` in `web/` and
  `internal/daemon/pi-device-test`: passed 3/3 (27.3 s, 16.1 s, 13.5 s).
  The test now starts at `web/tests/browser-shell.spec.ts:806`; the lines the
  report cites (815/823) are now the draft fixture, so the report predates
  later edits to the spec.
- The whole `browser-shell.spec.ts` with `OH_BROWSER_WORKERS=2`: 13/13 passed
  (1.0 min).
- Logs: `/var/tmp/agent-keep/browser-shell-long-draft-layout-check/run{1,2,3}.log`
  and `full-spec.log`; the earlier attempt's logs are in
  `/var/tmp/agent-keep/gate-flakes-wave-2/`.

Nothing showed whether the original failure came from the layout or from the
test. The composer field cap is based on available room and shrinks when the
terminal opens. The assertion already retries the layout with `toPass`. With
no failing case, neither side has anything to correct.

## Decisions for later review

- Close as `cannot-reproduce` instead of leaving it open. The alternative
  was to keep it open as a watch item. I chose to close it because two
  independent attempts, including a throttled 10x repetition, did not fail,
  and an open issue with no failing case would only block the lane. If the
  failure returns, a new report with the failing run's log can reopen it.
- Do not raise timeouts or relax the `history >= composer` share assertion.
  Without a failing case, that would only weaken the check.

Review level: evidence-only self-review; no runnable changes.

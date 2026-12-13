# Offline outbox recovery gate

## Cause

The test used an enabled composer and one matching user row as its signal to
check its POST counter. The composer can reopen before status is confirmed,
and the row selector matches a still-cancellable outbox item as well as a
message saved in history. The release gate passed the row and draft assertions
but read an empty counter. The gate log does not identify which recovery read
was late.

Twenty unchanged runs with six workers, Chromium CPU throttling at 4× and
0–250 ms of reply jitter passed. A controlled timing probe then held the cold
conversation status request across reconnection. In all three runs the old
row and draft assertions passed 7.8–8.2 s after reconnecting, with the cancel
control still present, zero POSTs and only the initial message in native
history. Once the status request was released, all three runs recorded one
POST, exactly one new native user entry and an empty outbox (10.9–11.9 s after
reconnecting). This reproduces the gate's observation without message loss.

## Fix

The spec reads native history through the synthetic host's authenticated API:
only the initial message may be present while Chromium is offline, and there
must be exactly one new user message after reconnection. It still requires
exactly one matching POST, one visible row, the intact draft and removal of
the stored outbox item. No delivery or reconnection code changed.

## Verification

- Recovery case: 20/20 passed with six workers, Chromium CPU throttling at
  4×, 0–250 ms of reply jitter (seed `outbox-gate-fixed`), and two bounded CPU
  hogs sharing the six CPUs used by the run.
- Full `app-shell.spec.ts`: 33/33 passed (three repeats, two workers).
- `scripts/test-focused.sh --area web`: static checks and all 2,571 unit and
  component tests passed.

Evidence logs and the temporary diagnostic source are in
`/var/tmp/agent-keep/offline-outbox-gate-recovery/`. The timing hold is not
part of the regression test.

Focused self-review: the new delivery assertion is a direct host read and
cannot pass for a local row or an empty outbox alone. Only one browser spec
changed; no production code, session, contract, daemon state or authorization
boundary changed, so no independent reviewer was needed.

## Decisions for later review

- Use native history rather than waiting on the browser POST counter alone:
  the counter detects request attempts, but cannot distinguish a delivered
  message from an attempt that failed before reaching Pi. Keep both checks.

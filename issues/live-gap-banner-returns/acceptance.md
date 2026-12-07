# Synthetic browser acceptance — December 7, 2026

Tested `b47fa87ad3c4759404b9070a70879e4eaff5a01e` with the ordinary
Chromium configuration, isolated browser profiles and synthetic local hosts
and fake Pi. No live service or real conversation was accessed.

## Existing regression coverage

```sh
umask 077
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/ms-playwright"
export OH_BROWSER_WORKERS=2 OH_REPLY_SEED=live-gap-acceptance
./scripts/test-focused.sh --area browser \
  --spec live-long-run.spec.ts --spec reconnect-paths.spec.ts \
  --spec reconnect-recovery.spec.ts --spec queued-send.spec.ts
```

The focused runner took the repository's host-wide browser suite lock and
used its default 0–60 ms reply jitter. The two-worker run passed 25 of 28
cases. Three `reconnect-recovery` cases (explicit retry after a daemon HTTP
restart, recovery across TLS gateway and daemon restarts, and a failed
recovery snapshot) failed at `page.clock.pauseAt(new Date())` with
`Cannot fast-forward to the past`, before they could check recovery. All
three passed on an unchanged, one-worker rerun with the same reply seed.

- `live-long-run`: a contiguous synthetic tool-calling run crossed the
  live-tail bound (`ring_truncated` was observed). The test recorded 302
  working samples at 25 ms cadence with no `event-gap`, no appearance in the
  DOM observer, and the final reply arrived.
- `reconnect-paths` exercises stream revival on wake and network return;
  `reconnect-recovery` exercises, among other cases, manual retry at an unchanged
  cursor, recovery across restarts, and a malformed frame at an unchanged
  cursor. These primarily check the **connection** notice, not the
  conversation's **missed-events** notice (`event-gap`).
- `queued-send` includes a direct check that a fresh conversation has no
  `event-gap` even when another conversation advanced the journal.

## Mid-turn stream interruption

A one-off copy of `live-long-run.spec.ts` used `createHostTest(false,
{ BROWSER_HOST_EDGE: "1" })` from the reconnect fixtures. Once the event
stream was open and the composer showed the turn was working, the probe
called `/fixture/edge?mode=cut` to reset the existing TCP connections. It
ran through the same locked focused runner. No reload or manual retry was
needed: stream diagnostics went `error` → `connecting` → `open` and the
composer was still working when the reopened stream and absence of
`event-gap` were asserted.

The probe passed. All 298 working samples showed `gap=false`, the DOM
observer recorded no appearance of `event-gap`, and the final reply arrived
with neither notice left on screen. The test also observed `ring_truncated`.
This rules out a stale banner in the observed brief interruption, not all
outages; it does not demonstrate clearing a notice that actually appeared
or verify that a conversation sequence gap was forced. The temporary probe
was not committed.

## Historical report

This is a regression check on the tested revision, not a reconstruction of
October 26, 2026. [The previous investigation](result.md) reproduced the
long-lived banner by overflowing the old live-tail bound and found the
historical metadata consistent with that explanation. The historical journal
could not rule out a successful reconnect. These fixture runs do not establish
whether reconnect, sign-in from another tab, or steering occurred at the point
where the historical banner appeared, or what caused that particular appearance.

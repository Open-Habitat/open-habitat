# Result

Spec fix; no product change.

Both cases counted every non-GET request as a write. Since "sound only on
the active device" became ordinary, every page reports which device the
person is on with `POST /api/v1/account/active-device`. That is an account
fact; it reads and writes no conversation, history or message, which is
what the two cases guard (a native history is read without writing to it; a
quota recovery resends nothing). The filter now leaves out exactly that
path and still fails on any other non-GET request. The quota case collects
the URLs instead of a count, so a future failure names the request.

## Decisions for later review

- Excluded the one path instead of counting only conversation and message
  routes. An allow-list of write routes would pass silently when a new
  write route appears; an exclusion of one named account report keeps the
  cases strict.

## Verification

`native-history.spec.ts` (11 cases) and `quota-pressure.spec.ts` passed in
the focused run with the other touched specs.

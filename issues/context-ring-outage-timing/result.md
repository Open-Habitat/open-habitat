# The slow recovery was a product regression: the backoff doubled after an offline blip

The spec is right and stays as it is. Since the outage-notice change the
browser's `offline` event asks the journal to check the event stream
(`suspect()`), and that check fails, as it must while offline, and counts as
one failed attempt. When `online` follows, `revive()` reopens the stream at
once; if that first attempt does not get through either, the journal waited
the second step of its backoff (6 s) instead of the first (3 s), although
the only evidence of a longer outage was the check made while the browser
itself said it was offline. Before the change the same blip waited 3 s.

A reconnect trace of the spec (`oh:debug-reconnect`) shows it: `suspect`,
probe `network-error`, `revive`, stream `error`, probe `network-error`, then
nothing for 6.0 s, although a snapshot read was answered 200 within 250 ms
of the simulated outage ending. With the trace on and the expectation
raised to 60 s, under a loaded machine: 5 of 6 runs recovered in 5.85–6.38 s
and one in 1.43 s (there a failed snapshot read's retry reopened the stream).

`revive()` now starts the backoff again: the network's return is news, and
failures counted before it say nothing about the connection now.

## Verification

- `web/src/app/conversationJournal.test.tsx` has the case (offline check
  fails, network returns, first attempt fails, next attempt after 3 s); it
  fails without the fix.
- `web/tests/context-ring.spec.ts` "the ring follows Pi's usage, compaction
  and reload", unchanged, `--repeat-each 6 --workers 1`, 0–60 ms reply
  jitter, while a full Go race suite ran on the same machine: 6/6 passed.
- `./scripts/test-focused.sh --area web` passed.

## Decisions for later review

- **Product fix instead of a longer spec timeout.** Alternative: raise the
  spec's 5 s expectation to cover a 6 s backoff. The 6 s was not an intended
  worst case, it was the offline check's failure carried over the network's
  return.
- **Left alone: a read the host answers does not reopen a stream that waits
  in backoff.** In the trace a snapshot read succeeded while the stream
  still waited. Letting any answered read cut the backoff short would make
  recovery faster still, but it changes when the journal reconnects on a
  flaky network, which the outage-notice work tuned deliberately.

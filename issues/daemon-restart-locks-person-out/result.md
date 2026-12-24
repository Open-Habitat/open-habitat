# Result

## What changed

`daemon.sock` is now proved by the same probe as the agent and guest listeners
(`probeListener` in `internal/transport/agent_linux.go`), and the queue in
front of that probe no longer decides whether the daemon starts:

- The probe is recognised by its random abstract address and the daemon's own
  UID. A dead probe of an earlier daemon, or any connection from another UID
  than the listener's peer, is closed and passed over.
- With more than 64 connections waiting, the 64 newest are kept for the server
  and older ones closed. Before, the daemon refused to start.
- A queue so full that the kernel refuses the probe is emptied until the probe
  fits, within the same one-second limit.

The checks of descriptor count, names, type, path, owner and mode, and the proof that the
path reaches the supplied descriptor, still refuse. The
probe's secret is now its address instead of the bytes it writes, as on the
other two listeners. No unit,
start limit or contract changed, so an upgrade needs only the new binary.

## Proof

- `TestStartupQueueNeverRefusesTheListener`: all four cases fail on the code
  before the fix. `TestSocketReplacementRejected` still passes.
- `scripts/test-daemon-stop-units.sh restart`, systemd as PID 1, shipped units,
  an agent at work, a stop slowed to six seconds and 100 queued requests. The build before
  the fix: five refused starts, then the service and all three sockets
  `failed`. After it: `systemctl restart` and SIGKILL both end with no refused
  start and an answering daemon, three runs of three.
- The shipped units without the slow-stop drop-in: a single open event stream
  makes a stop take 5.0 seconds, the daemon's grace for open requests. With
  20 requests a second arriving meanwhile, the build before the fix ended with
  the service and its sockets `failed`; the fixed build refused no start. Run
  by hand once each; not kept as a test. Without an open stream the stop took
  0.12 seconds, which is why an idle daemon restarts normally.
- An instrumented build of the old code logged `LISTEN_FDS=3` with the three
  right names on every refused start, first at the 64 limit and then at the
  stale challenge.

- One independent review by a Claude model found no defect in the product code
  and two gaps in the container proof (a stale log line could end the second
  round early; nothing checked that the burst met a stopped daemon). Both are
  closed and the proof was run again on both builds.

## Limits

- The queue is made by a synthetic gateway client and, in the kept test, the
  stop slowed by a drop-in; no installed host or real browser took part. The
  number of requests queued in the original report was not recorded.
- A request closed as surplus is answered as unavailable by the gateway, and
  the browser has to ask again.
- A daemon that really cannot start (a damaged configuration, for example)
  still reaches systemd's start limit.

## Decisions for later review

- **Surplus requests: keep the newest 64, close the oldest.** The alternative
  is to keep the oldest. The oldest have waited longest, so their browser is
  the likeliest to have given up.
- **A connection from an unexpected UID is closed, not a reason to refuse.**
  The daemon listener used to refuse the start; the agent and guest listeners
  already closed it, and so does the serving loop. Refusing let one stray
  connection keep a person out without protecting anything.
- **Units and start limit left alone.** Stopping the sockets with the service
  would also empty the queue, but it would drop every waiting request and
  leave a hard kill unprotected.

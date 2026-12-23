# Result

## Cause

The daemon's stop of its Pi processes did not hold the process alive. On
SIGTERM the daemon's context ends and `ConversationController.shutdown` starts
on a goroutine of its own: for each live conversation it asks Pi's companion
to shut down, and the companion writes the `oh-restart-stop` entry when a
turn is running. The serving function calls `shutdown` again as it returns,
and that second call returned at once because the first had already marked
the controller closed. The process then exited, and the unit's
`KillMode=mixed` killed Pi with SIGKILL before the companion had written
anything.

Whether the stop got its time depended on the listeners. With a browser
connected through the gateway, the daemon's HTTP server waits up to five
seconds for open connections, which is the five-second stop of a plain
`systemctl restart`, and the mark was written meanwhile. `host upgrade` stops
the gateway first, so no connection is open, the listeners close at once and
the daemon is gone in 15–30 ms. A plain restart with no browser open would
have lost the turn the same way.

## What changed

- `shutdown` returns, for every caller, only when the stop it began has
  finished (`internal/daemon/conversation_linux.go`). The daemon therefore
  exits after each Pi has been stopped through its companion.
- The conversations are stopped side by side. Each stop is bounded by itself
  (5 s for the companion, 4 s for Pi to end), so the whole stop stays within
  about ten seconds however many conversations are live, well inside the
  unit's default 90 s stop timeout. Before, they were stopped one after
  another.
- The wake rule itself is unchanged: an `oh-restart-stop` mark ahead of an
  aborted or unfinished turn, never the person's own stop, once per cut.

## Which upgrades get it

The daemon being stopped is the old release's, so the fix protects upgrades
**from** a release that carries it. The one upgrade **into** that release is
still stopped by an unfixed daemon and leaves cut turns unmarked;
`docs/operations.md` says so.

The successor cannot recognise those turns as cut by the upgrade. Without the
mark, the native history shows only an unfinished turn with no person-stop
entry, which is also what a Pi that crashed earlier looks like, and what is
left when a person stops a Pi too hung to record the stop.

## Proof

- `TestDaemonStopWaitsForTheRestartMark` (`internal/daemon`): a synthetic Pi
  whose companion takes 0.6 s to record a restart's stop; the context ends,
  and the serving function's own `shutdown` call must not return before the
  mark is in the native history. It fails without the change.
- `scripts/test-daemon-stop-units.sh` (new, rootless container with systemd
  as PID 1, no network): the shipped daemon service and its three listener
  units unchanged, the product binary, the pinned Pi 1.11.0 and Node 22.24.0
  with the real companion, one synthetic account and a synthetic model that
  starts `sleep 987` in the bash tool. The service and listeners are stopped
  in one `systemctl stop` with no connection open, as the upgrade does.
  - This tree: stop 0.18 s, systemd killed nothing, the mark is in the native
    history, the restarted daemon logged one `conversation_wake` with
    `trigger: turn_cut`, the catch-up reached the model, and nothing woke it
    again during the next check.
  - The parent commit's binary (`OH_DAEMON_STOP_BINARY`, argument
    `unmarked`): stop 0.03 s, systemd killed the command with SIGKILL, no
    mark, no wake within 80 s. This is the reported failure.

- An independent review of the change by a model of another family
  (gpt-6-astra) returned no findings; nothing was triaged.
- A release archive packaged from this tree passes `scripts/verify-release.sh`
  (the web bundle came from another checkout of the same repository; this
  change touches no web source).

- The `internal/daemon` package under the race detector: everything passes
  except `TestProcessCatchUpLogic` and
  `TestScheduleWillNotSendOnSubstitutedPiModel`, which fail the same way
  without this change and are filed separately (a worker's environment, and
  a stale fixture text).

## What remains

One announced `host upgrade` from a release that carries this change, on an
installed host with a turn running a long foreground command: the
conversation should wake by itself with the reason `turn_cut`.

## Limits

- The container proves what the unit's stop does to a running turn. The
  `/proc` remount, storage and the broker's binding gate are stand-in units,
  and no gateway, broker or `host upgrade` operation runs in it. No upgrade
  of an installed host was run with the fix.
- A Pi that does not answer its companion within the bounds above is still
  killed without a mark, as before.

## Installer

Nothing changes: the unit templates, the upgrade's stop and its order are as
they were.

## Decisions for later review

- **Unmarked cut turns are not woken.** The alternative was to wake, once at
  daemon start, every browser conversation whose history ends in an
  unfinished turn with no restart mark, no person-stop entry and no catch-up
  after it. It would cover the upgrade into the fixed release, a crashed
  daemon and a host reboot, but it changes the recorded rule that a crash is
  not woken: it would also wake a turn whose Pi crashed earlier that day,
  and a turn the person stopped while Pi could not record the stop. The
  smaller fix was chosen; the question stays open.
- **Parallel stop.** Stopping conversations side by side was chosen over
  keeping them in sequence with a raised unit stop timeout, because the
  sequence grows with the number of live conversations and the timeout is a
  unit change every installation would have to take.

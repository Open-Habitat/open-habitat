# Result: deleting a workspace reports an unrelated exiting taskfleet process as uncheckable

## What the server and page did

In the failing lab case the trash click did not move the workspace. The
delete dialog stayed on screen with *Työtilaa muistiinpanot ei voi poistaa
nyt* and one blocker: a `taskfleet` process (PID 3500089) could not be
checked; unknown blocks deletion for safety, and *Tarkista uudelleen* ("check
again") is offered. That is a truthful report of the deletion check's result
and lets the person retry, but it was caused by an unrelated process on the
host exiting during the check: nothing used the workspace, and the five idle
conversations were not holding it.

## Cause and order of events

`scanWorkspaceProcesses` read a same-UID process in its exit transition
(state R, empty `cmdline`, `/proc/<pid>/fd` owned by root with mode 0500) as
unreadable. `inspectWorkspaceProcess` also treated `ESRCH` from a pinned
descriptor after the process was reaped as an error rather than gone. Its
`settledProcessScan` retry started a fresh full `/proc` census after
`settleWait()`, so another unrelated short-lived process from other work on
the host could be caught in its place, leaving the blocker in the final
delete reply.

## What changed

- `scanWorkspaceProcessesPending` keeps the pinned directory descriptor for
  every unreadable process. `settledProcessScan` re-inspects those same
  pinned processes after the settling wait; a new process starting or exiting
  meanwhile is not part of that observation. The pinned process clearing or
  becoming gone removes the blocker; one still unreadable or found inside
  the directory still blocks. `scanWorkspaceProcesses` closes pending
  descriptors for existing direct callers.
- `inspectWorkspaceProcess` treats `ENOENT` and `ESRCH` on its pinned
  descriptor (`cmdline`, `cwd`/`root`/`exe`, `fd` entries) as gone, and a
  non-`ENOENT` `cmdline` read as unknown. Outer `os.Stat`/`os.Open` and
  `pinned.Stat()` use the same gone check.

## Proof

- New Go regressions failed on `ed4c258ef`: a real pinned exited process made
  `inspectWorkspaceProcess` return `unknown` instead of `gone`; and
  `settledProcessScan` blocked on a new unrelated unreadable process when the
  first one disappeared during the settling wait. Both pass with the change.
- Focused daemon checks (race detector) covering `WorkspaceDelete*`,
  `WorkspaceProcess*`, `WorkspaceFence*`, `Trash*`, `ProductBlockers*` and
  `PiWriter*`: passed.
- `lab-idle-pi-slots.spec.ts` focused (both cases): passed; the deletion case
  also passed 6/6 repeats with four short-lived process-churn loops and
  `OH_CPU_THROTTLE=2 OH_REPLY_DELAY_MS=60`.
- `scripts/test-web-fast.sh`: passed (3205 tests, check, typecheck).

## Limits

The full lab suite was not rerun here (the conductor runs it after the
round). A persistently unreadable same-UID process still blocks deletion and
shows the same truthful blocker with *Tarkista uudelleen*. No contract or
session-lifecycle change.

## Changelog

- Deleting a workspace no longer stops on an unrelated process that was only
  exiting elsewhere on the host.

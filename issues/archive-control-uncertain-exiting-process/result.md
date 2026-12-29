# Result: archiving with process agreement fails as control_uncertain when another process exits

## What the server and page did

The failing `POST /api/v1/workspaces` (`conversation_archive`, with the two
agreed `stop_processes`) returned `409` with error code `control_uncertain`
from the trace, not `archive_stale`. The archive was not applied; both
processes stayed running and the conversation stayed active.

The page maps both `archive_stale` and `control_uncertain` to the same
`refusals.changed` sentence, so the person saw "Arkiston muutosta ei tehty …
Tila muuttui toisaalla. Päivitä tiedot ennen uutta yritystä. Keskustelu
palautettiin listaan." ("The archive was not changed … The state changed
elsewhere. Refresh before trying again. The conversation is back in the
list."). Nothing about the conversation had changed elsewhere: the daemon's
same-UID `/proc` census had met an unrelated process that was exiting.

## Cause and order of events

Under `hidepid=invisible`, a process in its exit transition briefly remains in
`/proc` with state R, an empty `cmdline`, `exe` missing, and `/proc/<pid>/fd`
owned by root with mode 0500. Both `inspectOwnedPi` and
`inspectWorkspaceProcess` read that as `unknown`. The retry after
`settleWait()` rescanned the whole of `/proc`, so with other work exiting
processes on the same host (for example many short-lived test helper
commands), the retry could catch a different dying process and still return
`unknown`. `archiveInput` maps that to `control_uncertain`.

This reproduced deterministically by adding short-lived process churn next to
`web/tests/archive-processes.spec.ts` with
`OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250`: one confirmation returned 409 and
the page showed the same "state changed elsewhere" notice.

## What changed

- `scanPiWriterPending` returns the pinned `/proc/<pid>` directories of the
  processes that could not be read. `ConversationController.piWriter` settles
  and re-inspects only those same pinned processes, not a fresh full `/proc`
  census. A process that disappeared or was reaped now reads as gone; a
  process that became a Pi writer is still caught; a process that is still
  unreadable still blocks.
- `scanPiWriterExcept` closes pending descriptors and keeps the existing
  synchronous census result (used by unit and snapshot-adjacent helpers).
- `pinned.Stat()` treats `ENOENT`/`ESRCH` via `procEntryGone` as gone rather
  than making the census unknown.

## Proof

- New Go regression `TestPiWriterRetriesSamePendingProcessNotAFreshScan`
  failed on `ed4c258ef` with `unknown` when process A vanished during the
  settle and an unrelated process B became unreadable; it passes with the
  change.
- Focused daemon checks (race detector) covering `PiWriter*`,
  `KnownController*`, `Archive*` and `Close*`: passed.
- `archive-processes.spec.ts` focused (9 cases): passed.
- Reproduction with four short-lived `/bin/true` churn loops,
  `--repeat-each 2`, `OH_CPU_THROTTLE=4`, `OH_REPLY_DELAY_MS=250`:
  failed 1/8 before the fix; passed 8/8 after.
- `scripts/test-web-fast.sh`: passed (3205 tests, check, typecheck).

## Limits

The full ordinary/lab browser suites were not rerun here (the conductor runs
them after the round). A persistently unreadable (not exiting) same-UID
process still refuses the archive conservatively; its UI wording remains the
existing generic `control_uncertain` text and was not changed. No contract or
session-lifecycle change.

## Changelog

- Archiving a conversation no longer fails with "the state changed elsewhere"
  when another process on the host is only exiting.

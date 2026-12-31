## What changed

Pi 1.11.0 acquires and releases the shared `auth.json` and `models-store.json` locks without yielding between changing the directory and updating its exit-cleanup registration. Each attempt uses the same primitive as Pi's existing synchronous path, but contention waits and the transaction body stay asynchronous. The patch covers both the bundled CLI and the modular helpers. It does not change daemon shutdown or credential persistence.

Reaping a child in the daemon cannot identify the owner of the empty lock directory. A terminal Pi or Taskfleet worker in the same home may hold it. Keeping the fix in Pi retains the same canonical paths, exclusion protocol, heartbeat, and 30-second stale policy; the daemon does not remove any lock. The next release needs freshly built native core archives.

## Proof

- With the previous pinned runtime, an orderly stop after `mkdir` but before Pi registered cleanup left the replacement waiting **30.142 s** for `get_state`. The same test with the normal 8-second budget could not get a reply at three startup checkpoints.
- The rebuilt Linux amd64 core passed eight orderly stops (three early timings, four lock-operation boundaries, and just after readiness). The replacement answered in **250–294 ms**. With an independent, live holder running unmodified `proper-lockfile`, the replacement reported actual contention before the holder was allowed to release. The lock inode was unchanged and the replacement answered in **262 ms** including that contention.
- The credential-store tests saw the heartbeat after 15 s during a pending network refresh. A competing writer waited without blocking the event loop and read the new token only after publication; another waiter was cancelled without entering the transaction. A simulated compromised lock refused to publish. The existing one-use refresh and the pinned Pi's close-and-drain tests also passed.
- The frozen-clock ordinary-conversation test passed five runs without its manual unlock. The page-leave helper regression also passed five runs.
- Astra found no production regression and identified that the original live-holder test could release before the replacement tried to acquire the lock. The test now waits for observed contention, and the focused cases were rerun against the built core.

## Limits

This fixes orderly shutdown, not `SIGKILL`, host failure, or a hard helper timeout. None can run Pi's exit handler. The existing stale policy still cannot distinguish a dead holder from a live process that stops refreshing its mtime long enough. A rotated token killed before it can be persisted is not recoverable by a locking change. No installed runtime was changed.

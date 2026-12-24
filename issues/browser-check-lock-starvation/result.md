# Focused test locks serve queued runners in order

On the Linux test hosts, only the oldest registered waiter may try for the existing `flock`. An empty companion file holds live waiters as kernel byte-range locks; closing the descriptor or killing a waiter removes its ticket without recovery. The holder and its command still share the original lock, so old worktrees cannot overlap new runs. Old copies do not participate in the queue and cannot be made to honor its order.

## Proof and limits

- The new regression parks three waiters after they join, lets the holder finish, and starts its next batch while the original `flock` is free. The old script starts that batch immediately. The new script waits and then runs all four in order even when the paused waiters are resumed in reverse order.
- A plain `flock` contender cannot enter while a new holder is running. Conversely, an old-style holder blocks new waiters even with read-only lock files; killing the first waiter allows the next to run after that holder releases. The queue file still has zero bytes. Existing checks also cover timeout status and killing the wrapper while its test owns the lock.
- All 23 focused runner tests passed. The two queue regressions and cancellation regression passed together in ten repetitions. The FIFO implementation was exercised on 64-bit Linux; other platforms retain the previous `flock` behavior. Nothing about a release gate or an installation was exercised by these script tests.

## Decisions for later review

Keep the original `flock` as the exclusion mechanism so this does not need a simultaneous rollout to every worktree. Put ordering ahead of it, in live kernel tickets rather than a PID file or a broker that can leave stale entries. A shorter poll interval brings the oldest runner back sooner, but is not what makes the order fair.

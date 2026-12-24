## Result

Every child that carries a parent-death signal is now forked from an OS
thread that is never released (`internal/deathsig`). The signal can then only
mean that the process itself is gone, which is the reason it is there: no
orphan survives a dead daemon, companion or host. A thread that ends, such as
the storage measurement's, has started nothing.

All 20 places that set `Pdeathsig` go through `deathsig.Start` or
`deathsig.Run`: Pi, the command-list helper, Antigravity, the terminal and its
PTY, the editor, the server browser and its Chrome and Xvnc, Claude sign-in,
subscription usage probes, the integration tools and their supervisor, the
Microsoft MCP process, the companion's messaging, Signal and MSAL children,
the quota probe and iron-proxy. Google sign-in keeps relying on its stdin
closing, as before. Antigravity no longer needs a goroutine locked for the
life of each child, and iron no longer locks its main thread.

The storage measurement still ends its thread: a person's process may not
raise a lowered priority back, so the thread cannot be returned to the pool.

## Proof

- `TestStorageMeasurementLeavesRunningAgentsAlive` (daemon) starts 40 agents
  and forces a measurement after each. On the old code it failed on the first
  run ("agent 2 of 40 died during a storage measurement"); it passes now.
- `TestChildOutlivesTheThreadOfItsCaller` (deathsig) starts children from
  goroutines that then end their own thread. With `Start` replaced by a plain
  `cmd.Start` it fails with `signal: killed`.
- `TestOnlyThisPackageSetsTheParentDeathSignal` parses every non-test Go file
  under `internal/` and `cmd/` and fails if one names `Pdeathsig`.
- The existing ownership test that crashes a daemon and expects its direct
  child to die still passes, so the signal still does its work.

## Limits

- Not tried on an installation; the kill was reproduced and removed only in
  the tests above.
- A child started from test code or through a future third-party library that
  sets the signal itself is outside the guard.
- Starts share a small set of kept threads, one per start in progress and at
  most 32. A start that stalls (an executable or directory on a file system
  that has stopped answering) holds one of them for good; 32 such stalls
  would stop further starts. No stall was simulated in a test.

## Decisions for later review

- **Kept starter threads instead of removing the thread exit.** The alternative
  was to make the storage measurement not end its thread (measure in a child
  process, or restore the priority). That fixes one caller and leaves the
  next locked goroutine free to kill agents again; restoring the priority is
  also not permitted to an unprivileged process. The starter makes the class
  impossible whatever other code does with threads.
- **Several kept threads, not one.** The independent review pointed out that
  one thread would let a single stalled start block every later one. The
  alternative it suggested, a locked thread per child held until that child
  exits, costs a thread per running agent and puts exit observation into
  every caller; threads that are simply never released are simpler and keep
  the same guarantee.
- **A source guard test.** The project is wary of tests that assert what a
  file contains. This one is kept because the rule cannot be expressed in
  types and a single forgotten call site brings the fault back silently.
- **A new small package, `internal/deathsig`.** It holds no authority; it is
  shared by the daemon, the companion, the browser host, the quota probe and
  iron, so it could not live in one of them.

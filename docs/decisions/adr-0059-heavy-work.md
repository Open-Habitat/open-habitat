# ADR 0059: Reserve one heavy phase per Unix account

**Status: Proposed · 2026-12-28** · @heavy-work-isolated

Two conversations can each see enough available memory for a build and start
both. The machine can spend minutes reclaiming and rereading files without
killing anything. A warning arrives too late. A ceiling on the whole account
can spare a neighbour but still sacrifice the daemon and every conversation.

## Decision proposed

Ship one optional, independently callable **Habitat runner**, usable without
a running Habitat daemon. Taskfleet calls the same executable. On an enabled
host, `oh-heavy run --max 2G --wait 60s -- make -j2` asks for a ceiling and
runs the command only if admitted. The default wait is zero. Scripts can ask
for a separate versioned JSON event stream on an inherited descriptor; stdin,
stdout and stderr remain the command's. Human diagnostics go to stderr.

Start with **one slot per UID per host**, even for a smaller request. This
trades throughput for a reservation with no scheduler, lease database or
cross-user authority. It reserves a share of an operator's plan, not physical
pages. No pooling idle people's shares. Off by default: no new units, automatic
wrapping or changes to existing launches on an unconfigured installation.

### Size the slot before enabling it

Use root-owned local policy keyed by numeric UID, independent of conversation
counts. Budget for *all* eligible simultaneous accounts: sum of outer
`user-UID.slice` maxima plus OS, host services, new sign-ins, other users and
cache margin must fit physical RAM. Within each outer maximum leave measured
peak room for the daemon, conversations, editors, idle workers and other
unwrapped activity **in addition to** the slot. Check intermediate ancestors
including `user@UID.service`; reserve task and CPU headroom too. For example,
on 16 GiB with two accounts, two 6 GiB outer caps leave 4 GiB outside; a
2 GiB slot leaves 4 GiB inside each for ordinary work. Reduce concurrency or
move builds elsewhere if those margins don't hold. Don't count swap as RAM.

Keep the operator's outer controls. This is cooperative protection against
accidental overlap, not a sandbox against one's own UID. A raw shell, a new
unit or work requested from an existing build server can bypass it. Excess
ordinary load, shared I/O or global pressure can still stall the machine or
kill unrelated work. Monitor those separately; neither a quiet PSI reading
nor a successful admission promises responsiveness.

### Take the slot and start the actual process

Use a dedicated subtree below the lingering user manager. Give each phase a
fresh random ID, never reused. The extra slice keeps the memory counters
readable after a group kill empties the scope.

```text
ohheavy.slice
└─ ohheavy-<id>.slice     ceiling and evidence; stays active until read
   └─ ohphase-<id>.scope  command, children and group kill
```

The slot is busy if the runner holds the lock **or** the subtree still has
work. Every client uses the same runner, policy and local lock, not a
workspace, Taskfleet home or caller-selected runtime path.

1. Verify linger and a stable running manager, then take a nonblocking
   exclusive `flock` on a stable private file under the verified
   `/run/user/<uid>` (owner, type, no symlinks, never unlink or replace while
   running). Only the observer keeps the FD; close it in children immediately.
   Reconcile user-manager jobs and units with the kernel subtree. A starting, populated or draining phase occupies
   the slot. Only proven absence or recursive `cgroup.events: populated 0`
   with no pending start permits launch. Recover and stop any proven-empty
   stale phase slices first. A missing manager record with live descendants
   is **not** free. Reject inconsistent or unreadable state.
2. Start the transient phase slice with `StopWhenUnneeded=no`, then fork
   two blocked children: the exec stub and cleanup sentinel. Put both in one
   scope via the user manager's `StartTransientUnit` in fail mode with
   `PIDFDs`, equivalent to `systemd-run --user --scope`, **not** a service.
   Keep both unreaped through placement. Verify the job succeeded, its
   invocation, both memberships below the expected manager and slice,
   populated state, effective ancestor budgets and kernel files before giving
   the stub permission to exec. Neither child may fork before this
   one-shot grant. Arm observation and the cleanup sentinel before that grant.
   EOF, timeout or failed verification aborts the child. A late manager reply
   after a crash cannot authorize execution.
3. Emit `start` only for this acquired slot. Keep the lock until the phase
   drains, take the final reading, stop the empty phase slice and unlock.
   Never block cleanup on an event consumer. `wait` gives the busy reason and
   cancellable bounded retry outside the lock; `smaller` gives the configured
   maximum for an oversized request; `unknown` names missing support or
   uncertain state and runs nothing.
   No positive check-only token to spend later. After a crash the lock closes;
   the next caller checks the same tree, even after daemon or supervisor
   restart. A reboot clears both. No PID-only ownership or expiry that frees
   a live group. If the manager/runtime is being replaced, suspend admission
   until the previous tree and in-flight starts are reconciled.

Enable `MemoryAccounting` on both units. Set `MemoryMax` to the grant and
`MemorySwapMax=0` on the phase slice; set `OOMPolicy=kill` and
`KillMode=control-group` on its only scope.
Verify page-rounded `memory.max`, `memory.swap.max` and the scope's
`memory.oom.group=1`. Leave `MemoryHigh` unset initially: it slows allocation
and drives reclaim, not termination. Without swap that can prolong the very
stall we want to avoid. Check inherited throttles when sizing. Max can briefly
overshoot, fail an allocation or cause a local OOM.
Group OOM kills the workload together, except OOM-immune tasks (reject an
immune launcher). Require a finite `RuntimeMaxSec` as a backstop against
endless reclaim and abandoned work. Require Linux cgroup v2, verified linger,
memory delegation, hierarchical memory events, a working bus and successful
migration. Otherwise report isolation unavailable; never silently run an
explicitly protected command bare.

### Keep the caller's execution context

A transient **service** forks from the user manager. Same UID does not mean
same supplementary groups, umask, `NoNewPrivileges`, read-only mounts,
private `/tmp`, account bind on `/var/tmp`, cwd, environment or controlling
terminal. `--pipe` forwards streams; `--pty` makes another terminal. Even
reapplying `PrivateTmp` would make a different directory. That substitution
is unacceptable for daemon work.

A **scope** moves an existing child. The daemon is a sibling of the user
manager under the person's slice, not inside its delegation. Direct migration
can fail the common-ancestor permission check. systemd 255's user manager can
ask PID 1 to attach a same-UID process to its delegated unit. Test that exact
path; don't grant new privileges or change daemon drop-ins if it fails.
Use the manager API directly so neither command arguments nor the payload
environment go over the bus. Preserve argv without shell expansion, credentials,
namespace, cwd, umask, environment, streams and foreground process group;
use the runtime bus only for control. A terminal caller retains **its own**
context, not the daemon's. Reap the actual child and propagate its exit status
or terminating signal; keep runner errors and cancellation facts separate.

Moving the child also removes it from daemon-unit cleanup. Keep the observing
runner outside the scope. On normal payload exit stop any remaining members;
`setsid`, double fork and closed descriptors do not change membership. On
cancel, disconnect that ends a tool, or owner loss, stop that unique scope
with TERM then bounded KILL and verify empty. Use a tiny in-scope sentinel
in a separate session watching an owner-only pipe for EOF so killing the
runner's process group or restarting the daemon still triggers stop. The
sentinel closes inherited streams and unrelated FDs; the payload closes all
control FDs. For Pi tools tie the runner to the tool owner's lifetime too:
watch its control channel for EOF even if the runner itself survives. If cleanup fails, report it and keep counting
survivors; the manager runtime limit is the last resort. Detaching a tmux
client alone is not cancellation.

### Report facts, not guesses

Bind observation to boot, both invocations and cgroup identities. Subscribe
before start. Take a baseline on the fresh phase slice before attaching work
and reread after recursive empty, **before** stopping that slice. The scope
may already be gone. Record slice `memory.peak` bytes and coverage (final,
lower bound or missing), separately from command status. Require this
retention behaviour on the target kernel and manager; a file descriptor
alone doesn't guarantee it.

* Report **limit** with the verified ceiling when the slice records `max`
  and `oom` deltas in `memory.events.local` and `oom_group_kill` in its
  hierarchical `memory.events`, with no competing explanation: “Reached the
  2 GiB limit; the group was OOM-killed.” These are
  observed facts, not proof of which OOM domain selected the victim. A kill
  counter or `Result=oom-kill` alone can reflect wider pressure.
* Report **stopped by you** only for a confirmed user stop linked to this
  invocation, delivered to live work and followed by termination. Report
  **timed out** only for a proven runtime deadline and resulting stop, not
  merely a timeout during cleanup. Record the initiating action outside the
  group. A bare signal doesn't identify the sender.
* Conflicting causes, lost evidence, exit 137 or SIGKILL alone: **unknown**.
  Preserve observed events and ordinary command failures. Never infer a cause
  from a graph, missing heartbeat or last sample.

### Adoption and delivery

1. Ship the runner, capability check, operator sizing and disposable-host
   proof first. Scripts and explicit terminal builds get isolation immediately.
   Gate support on the real daemon-to-scope test as well as native shells.
2. On enabled accounts expose a Pi heavy-command tool through the bundled
   extension and route known build and suite entry points through it by
   default, including scheduled work. Show wait, cancel and outcome in the
   tool result. Don't parse arbitrary shell strings or require a prompt in
   each task. Label unwrapped activity as unprotected, not as a reserved job.
3. Taskfleet places the actual worker in a separate **tracking** scope inside
   the pane before exec, outside `ohheavy.slice`. Its heavy tools enter the
   same runner as Pi. Never reserve for planning, spawning or awaiting another
   worker. End and drain the phase first; reject nested reservation or child
   orchestration from inside one rather than waiting on oneself. The outside
   supervisor retains evidence and unfinished work if a worker disappears.

Taskfleet ownership would make ordinary scripts and Habitat installations
without Taskfleet depend on a worker orchestrator. Wrapping `taskfleet run`
would constrain its client, not what an existing tmux server forks. An
operator's per-person slice and documentation alone **are enough** when the
only promise is fairness between accounts and losing that person's sessions
together is acceptable, or heavy work always runs elsewhere. They cannot
meet the within-account promise here.

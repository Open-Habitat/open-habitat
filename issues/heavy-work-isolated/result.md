# Heavy work: proposal and proof plan

[ADR 0059](../../docs/decisions/adr-0059-heavy-work.md) is proposed, not
implemented. No change to installations or to Taskfleet. The product acceptance
criteria still need the disposable-host trial below.

## Decisions for the maintainer

* **Who supplies admission?** Ship the optional runner with Habitat and make
  it separately installable. Taskfleet depends only on its small process
  protocol when explicitly enabled. No privileged service, daemon API or new
  identity boundary. Do not have both products implement compatible-looking
  lock protocols: a version skew could admit two jobs.
* **How much concurrency to give up?** Start with one heavy phase per account
  and no lending between accounts. Two small jobs will sometimes queue even
  when both would fit. This buys a simple crash invariant. If the requirement
  is instead a dynamically shared host pool, stop here: that needs an arbiter
  trusted across UIDs and a separate authority decision.
* **Which work is covered?** Opt in at the operator, automate the supported
  heavy tools and repository entry points, keep the ordinary shell available.
  Recommend against claiming universal interception. If arbitrary uncooperative
  commands must also spare their own daemon, this proposal is insufficient.

## Evidence and limits

Read Open Habitat at `b3ee092e640bb10049d2c25b2425226ef640d50a`:

* `docs/operations.md` (Server sizing, service overrides and Per-person
  resource limits), `systemd/open-habitat-daemon@.service` and
  `internal/provision/linger_linux.go`: the exact broker slice override and
  lingering manager serve different purposes. The daemon runs as the person
  with `UMask=0077`, `ProtectSystem=full`, `NoNewPrivileges=yes`, private
  `/tmp` and its own persistent bind over `/var/tmp`. `KillMode=mixed` and
  `OOMPolicy=continue` neither isolate its descendants nor protect the daemon
  as a victim. No new override is admissible.
* `internal/daemon/pi_rpc_linux.go` sets the directory (including a pinned
  workspace), extra descriptors, filtered environment, Pi extensions, pipes,
  process group and parent death signal. `terminal_linux.go` can instead use
  a lingering tmux service. Moving a tool child preserves its own context;
  it does not transfer Pi's parent-death contract to grandchildren. A moved
  process is outside daemon cgroup cleanup even if it still sees the mounts.
* `internal/livelimits/livelimits.go` defines conversation counts and an
  estimate, not memory ownership. `memory-pressure-visible` needs observation
  times, gaps and attribution. Consume our own phase events there later; no
  process lists, command lines or other users' occupancy in admission replies.

Primary references for Ubuntu 24.04's systemd 255 / unified hierarchy and
Linux 6.8 baseline (recheck the installed build and kernel on the test VM):

* [systemd-run](https://github.com/systemd/systemd/blob/v255/man/systemd-run.xml),
  [scope](https://github.com/systemd/systemd/blob/v255/man/systemd.scope.xml),
  [execution environment](https://github.com/systemd/systemd/blob/v255/man/systemd.exec.xml)
  and [run.c](https://github.com/systemd/systemd/blob/v255/src/run/run.c):
  `start_transient_scope` waits for placement then execs locally, adding
  `INVOCATION_ID`; `--wait` is incompatible with `--scope`. The unit has no
  main PID or payload exit code. This is why the proposed parent waits itself.
  The kernel's [no_new_privs](https://docs.kernel.org/6.8/userspace-api/no_new_privs.html)
  persists across fork and exec. [Kill settings](https://github.com/systemd/systemd/blob/v255/man/systemd.kill.xml)
  apply to the unit stopped, not everything descended from its former members.
* [user manager template](https://github.com/systemd/systemd/blob/v255/units/user%40.service.in),
  [cgroup.c](https://github.com/systemd/systemd/blob/v255/src/core/cgroup.c)
  (`unit_attach_pids_to_cgroup`) and [dbus-unit.c](https://github.com/systemd/systemd/blob/v255/src/core/dbus-unit.c)
  (`bus_unit_method_attach_processes`): delegation includes memory upstream;
  on permission failure the manager tries `AttachProcessesToUnit` via the
  system bus. PID 1 checks active delegated target and matching sender,
  process and target UIDs for an ordinary sender. The last hop still uses a
  numeric PID. Never discover and move running trees by PID after the fact.
* [Resource control](https://github.com/systemd/systemd/blob/v255/man/systemd.resource-control.xml),
  [dbus-scope.c](https://github.com/systemd/systemd/blob/v255/src/core/dbus-scope.c)
  and [scope.c](https://github.com/systemd/systemd/blob/v255/src/core/scope.c):
  `PIDFDs`, `OOMPolicy`, `RuntimeMaxUSec` and `TimeoutStopUSec` are transient
  scope properties. `scope_add_extras` maps kill to the group bit. Both the
  runtime timer and a slow stop can yield `timeout`. Check actual files, not
  just successful D-Bus calls. Use `CollectMode=inactive-or-failed` and
  subscribe before starting; don't depend on querying a collected unit.
* [Kernel cgroup v2](https://docs.kernel.org/6.8/admin-guide/cgroup-v2.html)
  (Delegation Containment, Organize Once, populated notification and Memory
  Interface Files): old charges don't migrate, so move before heavy allocation.
  `memory.peak` is cgroup usage, not summed RSS. `memory.events` can include
  descendants. [memcontrol.c](https://github.com/torvalds/linux/blob/v6.8/mm/memcontrol.c)
  records `MEMCG_OOM` before victim selection; [oom_kill.c](https://github.com/torvalds/linux/blob/v6.8/mm/oom_kill.c)
  records `MEMCG_OOM_GROUP_KILL` at the selected group. They are not a joined
  event with a cause ID. Do not call a global victim a proven local kill.

Only a trivial `systemd-run --user --scope --collect --quiet
--expand-environment=no` shell probe ran locally. It observed a scope and
returned the requested exit 23. This was **not** a daemon migration, limit,
load, isolation, restart or multi-user test. No host settings changed.

## Independent ADR review

One independent reviewer raised three points. Checked each against source:

* Linger really is best effort (`linger_linux.go`); require it, not just a
  live bus that might vanish at the last SSH logout.
* The last group kill can race scope deletion. Keep a fresh, explicitly
  active parent slice through the final read. In v255 [slice.c](https://github.com/systemd/systemd/blob/v255/src/core/slice.c)
  starts the slice active with no empty callback; `on_cgroup_empty_event`
  in `cgroup.c` prunes inactive/failed units. In v6.8 [memcontrol.h](https://github.com/torvalds/linux/blob/v6.8/include/linux/memcontrol.h)
  `memcg_memory_event` propagates counters upward unless local-only events
  are mounted. Reject `memory_localevents`. Test retention before shipping.
* `calculate_high_delay` in `memcontrol.c` penalizes overage quadratically.
  The delay risk is real; no precise time estimate is established. Remove
  the arbitrary 90% high threshold, keep the hard cap and finite deadline.

## Proposal to Taskfleet (`heavy-phase-reservation`, read only)

Source `6e243fe19b8526132ab383e67876b29271159bac`, under
`crates/taskfleet/src/`: `run/admission.rs` takes shared admission for creates
and exclusive for upgrade, with inhibition and per-run lock ordering. Leave it
alone. `linux_lifetime.rs` starts a manager-owned server on a socket keyed by
Taskfleet home. `run/spawn.rs` and `run/direct.rs` can send `new-window` to
an existing server. A caller's cgroup, environment and mount namespace do not
become the pane's. The launcher handshake identifies the process immediately
before exec. `supervise/outcome.rs` distinguishes reported exit, confirmed
death after grace, and preserved work. Keep those rules.

1. In every pane launcher (including retries and direct launches), enter a
   fresh non-reserving tracking scope **in place** before the existing PID
   handshake and exec. Preserve PID/start identity, pane, cwd, tty, route and
   exit shim. Use a runner `track -- ...` mode that moves itself and execs,
   not a parent that reports its own PID. Keep server, supervisor and exit
   recorder out. Verify membership from the actual worker. This tracks idle
   worker costs, not a second heavy allowance. Account for them in sizing.
2. Bind `(run, node, attempt, phase)` to the new invocation before granting
   the payload. Pass a private event FD to `oh-heavy run` from the worker
   tool; the outside supervisor records version, monotonic times, state,
   granted bytes, peak/coverage, raw exit/signal, stop origin and reason in
   existing run events. No shell-text parsing. Keep attempt-specific cancel
   and observation endpoints outside the worker tree; on reattach reconcile
   only the same boot/invocation. No blind relaunch on a lost reply. Missing
   telemetry is unknown. A failed phase can leave a worker alive; do not
   synthesize worker death. On loss preserve the unfinished worktree.
3. Never hold a Taskfleet store lock during admission waits. Reject nested
   create/wait in a heavy scope by membership, not an inherited marker alone.
   Split the plan into finish phase, observe empty, spawn/wait, reacquire.
   Cancelling a worker must also stop its separately tracked active phase.
   Report unavailable on unsupported systems; disabled stays native.

## Disposable VM recipe (not for a shared machine)

Use a clean Ubuntu 24.04 VM, 16 GiB RAM, unified v2, two synthetic provisioned
people `alice` and `bob`, verified 6 GiB per-person slice caps and no swap,
plus an independent operator console. Use the normal broker and two browser
profiles. Commands below use Bash. `oh-heavy` and its flags are **proposed
acceptance fixtures**, not commands shipped today. Enable a 2 GiB slot for
each person, 60 s runtime backstop and 2 s stop grace in the candidate policy.
Do not start allocation tests until the readback and membership checks pass.

```bash
systemd --version; uname -r; stat -fc %T /sys/fs/cgroup; swapon --show
for u in alice bob; do
  n=$(id -u "$u")
  systemctl show "user-$n.slice" "user@$n.service" "open-habitat-daemon@$u.service" \
    -p ControlGroup -p Delegate -p MemoryMax -p EffectiveMemoryMax -p MainPID
done
```

Expect `cgroup2fs`, the two sibling services per UID and a delegated manager.
In Alice's **Pi shell tool** (not just the browser terminal) compare before
and after. Repeat in an interactive terminal and test Ctrl-C and shell job
control. Only the cgroup should change in the first two snapshots; compare
TTY state within the same launch context.

```bash
export SAMPLE='two words $HOME'
probe='id; umask; pwd; grep ^NoNewPrivs /proc/self/status; readlink /proc/self/ns/mnt; stat -c %d:%i /tmp /var/tmp; printf "%s\n" "$SAMPLE"; tty; grep ^0: /proc/self/cgroup'
bash -c "$probe"
# Test the underlying migration before there is a runner. Keep bus settings local.
rt=/run/user/$(id -u)
XDG_RUNTIME_DIR="$rt" DBUS_SESSION_BUS_ADDRESS="unix:path=$rt/bus" \
  systemd-run --user --scope --collect --quiet --expand-environment=no \
  --description='Disposable migration probe' --slice=ohheavy.slice \
  -p MemoryMax=256M -p MemorySwapMax=0 -p OOMPolicy=kill \
  -p RuntimeMaxSec=60 -- bash -c "$probe"
oh-heavy run --max 256M -- bash -c "$probe"
printf abc | oh-heavy run --max 256M -- sh -c 'wc -c; exit 23'; echo "$?"
oh-heavy run --max 256M -- sh -ec '
  cd "/sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup)"
  grep . ../memory.high ../memory.max ../memory.swap.max memory.oom.group
  sleep 5'
```

Expect 3 then 23, Pi `NoNewPrivs: 1`, same mount namespace, phase slice
high `max`, max 268435456, swap 0, scope group 1. The raw migration probe
uses just a scope, not the runner's evidence mechanism. In Alice's second conversation and
Bob's first run `for i in {1..90}; do date +%s; sleep 1; done` throughout
the allocation test (restart the loops just before it). Send a further
turn in each, and sign in afresh in a private
browser during the allocation. Require prompt replies, uninterrupted ticks,
unchanged daemon PIDs and no other lost sessions. Repeat the operator check.

In Alice's first shell use a private directory visible from both launches:

```bash
D=$(mktemp -d "$HOME/phase.XXXXXXXX"); export D
S="/run/user/$(id -u)/phase-test-$$"; export S
tmux -S "$S" new-session -d -s old 'sleep 600'
tmux -S "$S" display-message -p -t old '#{pid}'
tmux -S "$S" new-window -d -t old -n worker oh-heavy track -- bash -c '
  grep ^0: /proc/self/cgroup > "$D/worker"
  oh-heavy run --max 256M -- bash -c '\''grep ^0: /proc/self/cgroup > "$D/phase"; sleep 15'\''
  sleep 30'
timeout 10 bash -c 'until test -s "$D/phase"; do sleep .1; done'
grep . "$D/worker" "$D/phase"
oh-heavy run --max 256M -- true
oh-heavy run --max 3G -- true
```

Expect distinct tracking and heavy scopes, neither the server's; `wait`,
then `smaller`. After 16 s `oh-heavy run --max 256M -- true` must start
while the worker is still alive. Repeat with the integrated Taskfleet launcher
using two runs on its same managed socket, verifying the same server PID,
actual handshake PID membership, parent waiting while child enters, cancel
while queued, supervisor restart while busy, and work preserved on worker
loss. The raw tmux reproduction alone does not qualify that integration.

```bash
for i in {1..30}; do
  export i
  for j in a b; do
    oh-heavy run --max 256M -- bash -c 'echo start >> "$D/$i"; sleep 1' &
  done
  wait
  test "$(wc -l < "$D/$i")" = 1 || break
done
```

Require one start per pair and a busy reply for the other. Also race the
pane against Pi, changing `TASKFLEET_HOME` for one runner invocation. A queued retry
starts only after empty. Kill the observing runner, not the payload:

```bash
oh-heavy run --max 256M -- bash -c 'setsid sleep 45 </dev/null >/dev/null 2>&1 & echo $! > "$D/detached"; wait' &
r=$!
timeout 10 bash -c 'until test -s "$D/detached"; do sleep .1; done'
p=$(<"$D/detached"); grep ^0: "/proc/$p/cgroup"; kill -KILL "$r"; wait "$r"
oh-heavy run --max 256M --wait 10s -- true
ps -o stat,cmd -p "$p"
```

Require no live detached child at readmission. Repeat with ordinary shell
exit instead of `wait`, and with daemon restart from the VM console
(`systemctl restart open-habitat-daemon@alice.service`) during a Pi launch.
Do restart cases separately from continuity tests. Inject launcher death on
each side of grant; never two payloads, and no exec on premature EOF. If a
new shell is needed, re-export `D` and `S` using the previous values.

Finally exercise evidence in Alice's tool, one at a time:

```bash
oh-heavy run --max 256M -- bash -c '
  cg=/sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup)
  [[ $(<"$cg/../memory.max") == 268435456 && $(<"$cg/memory.oom.group") == 1 ]] || exit 77
  setsid sleep 45 </dev/null >/dev/null 2>&1 & echo $! > "$D/victim"
  sleep 5; python3 -c "a = [bytearray(1048576) for i in range(400)]"; wait'
ps -o stat,cmd -p "$(<"$D/victim")"
oh-heavy run --max 256M -- sh -c 'exit 137'
oh-heavy run --max 256M -- sh -c 'kill -KILL $$'
oh-heavy run --max 256M --timeout 2s -- sleep 30
oh-heavy run --max 256M -- sleep 30
tmux -S "$S" kill-server
```

Stop the last sleep via the person's Stop control. Require a named 256 MiB
limit and group OOM evidence for the allocation, no live sleeper, unknown
cause for both 137 cases (different raw statuses), deadline then confirmed
user stop. Pause the observer after exec in a test build, let the scope
vanish, then resume: the active parent must still yield local `max`/`oom`,
hierarchical `oom_group_kill` and final peak. Repeat the allocation 200 times
serially under representative VM load (omit the 5 s lead-in); count missed
limit reports and reject any unexplained miss. Repeat with linger disabled
on a test account while its SSH login still holds a bus: expect unavailable.
Compare peak and coverage with kernel evidence; repeat fast exits
and intentionally drop observation: missing proof must give unknown, never a
fabricated limit or zero. Check the operator's `journalctl -k -b -g 'oom|OOM'`
for the tested cgroup; don't grant journal access to agents. Reboot this
VM during another sleep phase (`systemctl reboot`), sign back in and verify
`oh-heavy run --max 256M -- true` succeeds. On another VM
without memory delegation and on a non-Linux runner, `oh-heavy run --max
256M -- touch "$HOME/should-not-exist"` must report unavailable without
creating the file. With policy off, ordinary launches behave as before.

# ADR 0060: Who can see work on the server?

Proposed · 2026-12-28

When memory runs low, a person needs to know whether stopping their own
work would help. An administrator may need to ask someone else to stop.
Neither needs to see what the other person asked an agent to do.

**Keep three answers separate.** The gateway samples the machine. A person's
own daemon describes and can stop their work. Only the administrator's table
needs a new reader. On the chosen `/server` page the gauges come first and
the processes immediately below. The rail warning must still work when the
table cannot be read.

## What everyone gets

All signed-in participants who enable the experiment get the same machine
readings, with times and missing values. Plain advice by the composer says whether to wait before
starting heavy work and links to the page. A personal quota comes separately
from account storage; it is neither the space left on the volume nor a reason
to warn the whole server.

For the ordinary table, start with **only** the caller's daemon. Include
unassociated processes. Each own row names the program by the kernel's short
process name (`comm`), bounded and made safe as text, so the person can tell
which of their own programs takes the memory; no command line, arguments or
path is sent. Add one estimated remainder in bytes, not a bucket
per account, process count, list of identifiers or drill-down. Use physical
memory in use including cache (`MemTotal − MemFree`) less the caller's
proportional resident memory (PSS, once per distinct process, including
unassociated ones). Do not subtract summed RSS: two processes can map the
same pages. This is a different question from how much memory could still
be made available, which includes reclaimable cache. Label the remainder as
including cache, kernel, services and other work. Match samples within one
sampling interval; if the sweep is incomplete, PSS unavailable, inputs stale
or subtraction inconsistent, show unknown, not zero. Round the estimate to
64 MiB. Never compute it by enumerating the other accounts.

This is a limit on what Habitat sends, not on what the host exposes to a
native shell or agent. `hidepid` does not hide cgroup files; what those
reveal depends on the installation. Nor does rounding prevent inference.
On a two-person server a change in the remainder may effectively reveal the other person's activity. Even
machine totals alone reveal timing. No extra per-account data in errors,
headers, push events, download data or hidden fields. **Tell everyone** at
sign-in and on the page about that inference and, when enabled, exactly what
administrators can see, even if the person has not enabled the page. Explain
the same boundary to the operator before activation, including notice to
non-Habitat users of the machine. Turning off one's own UI is not an opt-out
from a host census.

## The administrator's additional read

`open-habitat-proc.service` mounts procfs with `hidepid=invisible` (2) and
an exemption GID. Neither the gateway nor a person's daemon has that group.
`ProtectSystem=strict` is a write restriction, not a grant to see PIDs.
The root broker can see them, but putting a frequent parser of user-controlled
process data beside account creation and removal gives a parser bug root's
reach. Exempting the network-facing gateway would expose raw process data
to every gateway compromise. Asking each daemon alone misses services,
accounts without a running daemon and processes a tenant chooses to omit.

**Use a small non-root local reader**, separately installed only by operator
opt-in. Add just its service to the existing logind/polkit exception policy:
grant `SupplementaryGroups` in the unit using the same validated
`open-habitat-proc` GID as the mount, no permanent group members. Keep the
host mount and the other units unchanged. Verify the
actual mount, GID, credentials and visibility inside the unit at startup;
fail closed on drift. A dedicated UID, no capabilities, `NoNewPrivileges`,
read-only system, hidden homes and service state, private devices and tmp,
no network or child programs, bounded resources, no core dumps. Only an
inherited Unix listener in a root-controlled directory, gateway-only mode
and a reader-side gateway peer UID check. The gateway checks the filesystem
socket, ownership and parent chain using the `udssecure` pattern, not the
peer UID of a systemd-created listener (that would identify PID 1). Allow
one fixed snapshot request, no PID, account, filename, signal or general
query as input.

Read numeric process directories through pinned descriptors, only `status`,
`stat` and a system-service classification bit derived locally from `cgroup`
(host-managed service under `system.slice`, no path leaves the reader).
Bound reads and check before and after against UID and start identity.
Skip races, mark incomplete coverage. Use effective UID for the census;
mixed credentials never get a personal work link. Only inside the gateway,
join UIDs to current committed bindings. Use the
existing administrator access-list identity (provider subject) for a bound
account, never the Unix name or UID. Group unbound processes separately by
opaque account key with a generated label, system services in their own
section where proven by host service identity, unknown otherwise. Do not
infer membership from a name or UID range or filter to active logins.

The reader returns UID, PID, start ticks (internal join only), age, a program
label from a fixed dictionary or unknown, approximate RSS and CPU cores from
non-child user + system tick deltas over elapsed time. For other people's
census rows `comm` is mutable, may contain secrets and is not an identity:
match whole names to constants and never return raw names. (The person's own
rows above use their bounded safe `comm`, because only the person's own work
is described.) Use a fresh opaque row key for the browser. Per-row
RSS is not additive. Use PSS for sums where complete, otherwise mark sums
missing; still allow account sorting by largest resident process, clearly
labelled as such, and by measured CPU totals.

The exception defeats hiding, **not** the separate checks on `io` or
`smaps_rollup`. Do not add ptrace, DAC bypass or root for those columns.
While the site census is enabled, running daemons may supply their own PSS,
disk rate and work associations through a separate bounded, write-only Unix
report socket at the gateway. Authenticate the kernel sender UID per message,
map only a current binding and join only matching live UID, PID, boot and
start ticks in the same sample window. Never disclose a census back, start
a daemon, or let an administrator call into another person's daemon. Treat
reports as tenant claims, not evidence for enforcement. Reject foreign rows,
replays, stale bindings and oversized reports; rate-limit per UID. Map local
numeric groups to short-lived opaque conversation and worker groups per
account. **This deliberately reveals how many distinct active groups are
observed per person**, not just account totals. It is necessary for the
chosen conversation grouping, not a count of all working conversations or
a change to `live_limits.go`. Include this disclosure in the notice and
approval. Only enumerated work kinds (conversation, worker, managed process,
unassociated, unknown), no real conversation or run identifiers. Missing
reports leave visible rows with unknown fields, including service I/O.
Disk activity is the change in `read_bytes + write_bytes` per second, not
space used; waited-for children can enter these counters, so mark estimates
and don't add overlapping deltas. Prefer one disjoint group counter where
available. Reset baselines on identity changes or regressions.

Only the dedicated administrator GET returns this projection. Register it in
`administratorRoutes` for normal audit and confirmation policy. Check exact
origin/route, current authenticated session, admission/deny, healthy
administration, `isAdministratorLocked` on the session subject, site enablement
and effective experiment **before** fetching and again at response commitment,
including every page of a snapshot. Serialize the final session/role decision
with revocation; don't hold the auth lock over reader I/O or slow clients.
No role from browser state, Unix name or pending designation. Buffer a bounded
reply; never stream past revocation. No-store, no public, guest, agent or
ordinary-route fallback. Clear privileged rows on lost authorization, stale
contact, account change or leaving the page; discard late responses. No
arguments, paths, titles, environment, command previews or arbitrary strings
in any resource row, error, audit payload or history. Resolve one's own
conversation titles locally from existing authorized state.

A stolen admin session can track accounts, activity and associations and
save what it sees. It gets no new control over others. A compromised gateway
can ask for the same projection regardless of its role checks. A compromised
reader could inspect **more** than the projection, notably command lines and
other globally readable proc entries, and leak them through its replies. The
group is not a field-level sandbox. That residual risk and the extra service
are the price of seeing even nonparticipating processes. Without operator
approval keep the socket, reader and daemon reports off; never weaken
`hidepid` to fill a gap.

## Which work is mine, and what Stop means

Stop is for a managed job: the detached `pi-processes` launch and the
members of the process group it leads. Use the existing owner and its
peer-checked bridge, not a second job registry. Taskfleet alone cancels
its own runs; no job may be stopped here if it would signal a Taskfleet
worker. Unmanaged work inside an agent turn points to the conversation's
own Stop.

Linux 6.8 must work. The spawner pins the leader's proc directory at
launch. In the **same spawning event loop**, the native owner checks the
pinned leader's birth ticks, UID, direct parent, session and group, then
calls its normal group-signal primitive synchronously, with no turn of the
loop in between. Require the shipped daemon's unprivileged, capability-free
`NoNewPrivileges` context: membership in a detached session is not by itself
proof that a descendant cannot acquire another account's credentials.
An exited but unreaped leader still reserves the number.
Linux v6.8 `kernel/pid.c` (`__change_pid`, `free_pid`) retains that number
until all PID-type attachments are gone. Pinned Node v22.24.0
`deps/uv/src/unix/process.c` (`uv__chld`, `uv__wait_children`) waits on the
handles of its own event loop; `src/spawn_sync.cc`
(`SyncProcessRunner::TryInitializeAndRunLoop`) runs a separate loop. That
explains why `spawnSync` does not itself reap the leader, but the numeric
signal must be issued by the actual spawner, not a subprocess: if the
spawner dies, its children can be reparented and reaped while a subprocess
continues (`kernel/exit.c`, `forget_original_parent`). No raw numeric
group signal may outlive that reaping fence.

Once Linux 6.8 has reaped the leader, a surviving group is read-only here.
A previously live member is not a guard across a separate numeric lookup:
if the last member exits, the number can be recycled. Linux 6.9's
`PIDFD_SIGNAL_PROCESS_GROUP` can reach the original group through an
original leader handle, even after reaping (`kernel/signal.c`), but is
not a prerequisite or fallback for this slice.

Attribute children only through
verified live lineage or proven job membership; choose the nearest verified
owner, count each process once. A detached child without proof, a shell
started elsewhere or lost launch state after restart stays unassociated.
Never guess from command, cwd, age or reused PID. A known surviving job is
not an unknown process. Reconcile ownership on handoff and invalidate old
controls.

Offer Stop only for a recognised, still managed own instance. Name the scope,
unfinished output and possible lost changes before confirmation. Use an
owner-only CSRF-protected write with a short-lived single-use target bound
to the session, launch and generation, and an idempotency key. Under the
owner's lifecycle lock recheck session routing, authority, generation, live
handle, UID, start and job membership. Refuse on mismatch or missing proof.
One confirmation covers the named job and its in-group members, whatever
row opened it. Say what can be left unfinished. Detached processes are not
part of this scope; do not claim they stopped. No arbitrary kill API or
automatic escalation.

A signal sent or a leader's exit is not proof of an empty job. A
signal-zero `ESRCH` proves absence; a positive numeric probe alone cannot
identify survivors. Pin a bounded set of member proc directories in the
same reaping fence as the signal. A pinned witness still in the original
session at both ends of a later sweep excludes number reuse during that
sweep. Name only proven live survivors; without that evidence, report
unknown rather than declaring success or describing a reused group. A
detached session also makes the Taskfleet check stable across the write:
an already-launched worker outside the session cannot join it, and new
workers launch in their own tmux panes, not as members of the job.
Distinguish a requested stop from proven cause, timeout and confirmed limit.
Deliver the same operation result once to the person and through the owning
agent's private process notification path, not as a new user turn. Never
copy this view into a shared conversation or notify a successor using only
a recycled conversation or process identifier. Reconcile by
operation ID after a lost reply; on lost evidence report unknown, not success
or a repeated signal. **Avaa btop** opens a fixed invocation in the person's
own terminal, with normal Unix visibility even for administrators; report a
missing executable, never install or elevate.

## Sampling, warning and gaps

One gateway sampler every two seconds, not one per tab. Use `MemAvailable`
over `MemTotal`, `/proc/stat` deltas and memory and CPU PSI `some` from
`/proc/pressure`. Disk every minute via the broker's existing home filesystem
figures, not `statfs` in the gateway's `ProtectHome=yes` namespace. No host
paths chosen by clients.

Share bounded process sweeps (one per UID and one census per five seconds
at most). Scan for the caller while monitoring; run the census only for an
authorized request. The exception is the optional site reporting above:
running daemons publish their own measurements on a fixed cadence while
operator and site policy enable reporting, not in response to individual
admin visits. Keep at most two samples, expire after ten seconds and purge
on disable or binding change. This costs a sweep per running daemon even
with no admin present; it avoids disclosing who is watching or when. Bound
PSS work separately and show partial coverage, not a false complete list.
Rotate through large snapshots with bounded pages. Keep only the
short numeric window needed to detect own job growth while monitoring;
no historical process lookup. Missing PSI disables its test, missing cgroups
mean no group attribution or limit diagnosis, missing disk means unknown
space or rate independently. Never substitute zero or infer GPU load.

Initial thresholds for calibration, not forecasts. In the reported decline
15% available would have warned about fifteen minutes ahead; pressure alone
about five. Use one dot, with accessible reasons:

| Reason | Set | Clear |
|---|---|---|
| Available memory | below 15% twice | above 20% for 60 s |
| Volume available | below 5% | above 8% twice |
| CPU PSI some, avg10 | above 20% for 5 min | below 10% for 60 s |
| Own verified job | at least half the machine and grew by at least 20% of machine capacity in 5 min | verified end or no growth for 60 s |

Use consecutive fresh intervals, not repeated reads of a cached value. Gaps
reset qualifying runs, not active warnings; mark stale evidence. Clear the
dot only after every reason clears. Busy cores alone never light it. One
administrator notice per machine episode, not per poll; private job warnings
stay private. These are advice, not admission control.

While only live readings are enabled, sample on demand. For unattended
history require separate operator enablement and site permission: the site
rule `server_history` (off by default) together with the site's experiment
permission for Server state, the one person's switch that owns both the
page and its administrator history. Reuse the
broker's capacity probe behind a fixed volume-only read, never a remembered
user's credentials. Keep one hour of two-second machine samples in RAM.
For post-restart diagnosis
keep a bounded rolling day of minute summaries in private gateway state:
last/min/max with source times, coverage and gaps per metric, warning changes
and their times. No identities, per-job reasons or process history. Replace
atomically each minute, reject invalid state, expire after 24 hours, mark
lost minutes and restart boundaries; never interpolate. Only administrators
get history. Browser contact gaps are a separate local time series, not proof
of host failure. In the development measurement a two-second tick with
history took about 0.14 ms and 13.7 kB of allocations under the race
detector; the full day file was about 400 kB and its atomic minute replacement
took about 31 ms, about 576 MB written per day at steady state. That cost is
why unattended collection stays off by default. Keep the last day of observation intervals in that tab only,
scoped to the session; distinguish hidden/suspended time from measured silence.

After 15 seconds without a response in an active tab show last contact time
and last known machine state, with no claimed cause or conclusion about work.
HTTP 503 is a reply, not silence. A fresh reply with missing figures is a
third state. Keep drafts and pending send identities across navigation;
on return reconcile acknowledgements and job state before enabling retries.
Never resend automatically.

`heavy-work-isolated` shares launch identity, optional group measurements,
termination evidence and machine headroom. It decides delegation, grouping,
limits, reservations and admission including simultaneous starts. A green
gauge is not a reservation, and this decision requires none of those changes.

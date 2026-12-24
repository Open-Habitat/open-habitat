# ADR 0053: Install the newest release once and repair what is there

Proposed 2026-12-24 · @newest-release-and-doctor

**One target, one maintenance window.** Run the newest verified release's
`open-habitat host upgrade` from outside `current`. The command stages itself,
invokes the verified staged owner, runs doctor **before opening entry**
and checks what actually started. Never run intermediate Habitat releases.
A two-month absence changes the number of findings, not the command.

This would replace [0051](adr-0051-upgrade-chain.md) in full, the named
successor choice in [0029](adr-0029-installation-baseline.md) and the fresh
successor/exact predecessor clause of [0045](adr-0045-release-mirror.md).
Keep one release-contained operator, explicit consent, the existing owner and
journal, fix-forward recovery, and independent verification of mirror bytes.

## Which release?

The installer resolves the highest stable product version from the official
GitHub release list, not a mirror's answer or an editable “latest” pointer.
Compare numeric versions; exclude drafts and prereleases. Require immutable
assets and complete trusted release metadata; a missing platform, ambiguous head or
incomplete publication stops delivery, never selects second best. Verify the
operator **before execution**, package and manifest digests, platform, product
inventory and selected profile closures, including reused archives. A connected
administrator can transfer those pins separately from mirrored files; offline
means newest **as of that handoff**, not proof nothing newer exists. Stage
all prerequisites including needed apt packages before closing. Reject downgrade
and a different digest for the same version. Exact healthy target: no change;
exact unhealthy target: offer repairs, not a second switch.

Publish a higher fix for a broken release. A site already on it takes the fix
like any other site; never roll back identities or binaries. Until then warn
operators and pause installations. This is **not enforced withdrawal**: a
new installer can still pick the bad build, particularly offline. Choose
that exposure explicitly over maintaining a second release authority. Refresh
the selection before maintenance (offline, confirm the handoff and its age);
if it changed, preview again. No network
check redirects or blocks an operation already in recovery.

## What the commands mean

`open-habitat doctor` explains my settings and socket (or the selected
component); `host check` checks the declared installation without changing it.
`doctor --host` shows those host findings with remedies; `--repair` explicitly
applies the approved ones, and `host upgrade` already does that for its target.

Reuse checks, plan IDs, dry runs, maintenance and interruption approvals.
Default to inspection: a diagnosis must not restart a service or end a share.
Report condition, scope, effect, verification, serving/fenced state and exact
next action without secrets. For example: “Both iron directories contain state.
No files moved. Keep entry closed; compare both with the saved evidence.”

## Where changes belong

A component may read an older form or update its **own** data under its normal
lock if it can safely start, retry and serve without coordination (for example
Microsoft connection names). Everything requiring stopped writers, several
owners, a policy decision or a prerequisite for startup is an explicit call
from maintenance: recognise, repair, read back. Startup alone cannot move a
key tree out from under two services; a root converter for every home would
need authority it should never have. Use ordinary functions and the existing
journal, not a migration engine or a registry.

1. Inspect open operations first. Otherwise compare the live generation,
   saved site and policies with the declaration and native authorities.
   Authenticate the **observed** source independently, not by a field in the
   target: match its release manifest to a trusted publication pin supplied
   with delivery and verify installed bytes before invoking them. Include the
   observed source tag in the offline request; if unavailable or unpublished,
   name the missing pin and require supervised provenance checks. New manifests
   carry target inventory and per-platform supported writer hashes, not a
   Habitat source; verify retained bytes against those, never a home or link
   alone. Still read old manifests. Bind observed digests, selectors,
   machine, configuration, work, repairs and target to the approved plan.
   Probe notice, census and restart support; show missing notice or restart,
   use list-only counts if necessary and require consent for unknown work.
   Before editing the site, retry prior pending home gates with their original
   owner and receipt while still selected. An unresolved old gate blocks the
   switch: the new owner cannot safely finish it. Stage privately; journal
   publication of the release-only site edit under the existing lock. Record
   old and new hashes before rename; resume only at a proven endpoint. Check
   space including retained generations, packages, mounts, quotas and session
   policy. Replace only recognised managed forms. A local override, unknown
   selector, changed admission or unexplained UID stops before shutdown.
2. Recheck under the lease after notice. Exclude removals, fence reboot and
   entry, quiesce writers and prove closure. Capture broker and gateway proof
   before mutation. Rehearse recognition and expected deltas against staging;
   recheck stopped inputs before the first irreversible write. A mismatch
   after closure stays fenced. Root publishes generations, policies and links,
   and moves verified iron state with both services down. Only the broker
   assigns accounts; compare bindings, ledger/head, admission and gateway
   records, accepting only the exact declared delta (e.g. one new companion
   and one generation per eligible missing companion). Never reconstruct
   ownership from a home.
3. Before reopening, run home work as the broker-bound UID, never as root
   or via personal PATH.
   **Taskfleet is the hard case.** Its 0.34 router cannot admit a populated
   unpartitioned schema-3 home. Bring a pinned 0.29.1 compatibility writer
   for that form. Reuse an existing verified writer at its original path;
   otherwise install once at a root-owned digest path outside rotating
   payloads. Never repoint a retained link. Under Taskfleet's own gates, use
   its native isolated-4 admission, then the target's isolated-5 admission.
   No Habitat hop or run copying. Reprobe under lock at each gate; recover
   inhibits only with matching callback evidence. Empty homes initialise
   directly; provisioned 4 needs its writer even if empty; 5 needs verified
   routing, not another conversion. Preserve original paths, writers and live
   launchers. A newly pending home (including admitted 4 awaiting 5) keeps
   new launches blocked; doctor retries through this operation's owner while
   selected, without another outage. Reopen for others only with proven writer
   continuity and durable retry evidence. Never take over an unknown inhibit.
4. Start in dependency order behind the fence. Verify listeners, adopted
   bytes, preservation and the new-run guard, then accept and reopen once.
   Report any pending homes and any rules requiring separate `host apply`.

A stopped operation belongs to its recorded owner, not to today's newest
release. Continue unchanged with its proof and approvals, even after a switch.
A split publication or deterministic owner defect requires the existing
[stopped-upgrade procedure](../operations.md#continuing-a-stopped-upgrade),
not a reset or takeover. Publishing a fix alone does not reopen such a host.
An inactive service on an otherwise intact installation needs independent
closed-state proof in place of its live checks; if unavailable, stop and name
what the administrator must restore. Never equate “down” with “safe”.

## First release and retirement

The new operator takes installations from 0.1.21 onward directly, including
pending homes only after reconciling their recorded gates. This is a test
floor, not a list in the reader. Earlier sites get one supervised preflight
against the same target: establish source proof, finish open operations,
drain pre-schema-3 supervisors and tmux, prevent old writers returning and
qualify their records with a pinned native schema-3 helper before admission. Trace
legacy companions, keys and sharing changes explicitly. If a form cannot be
proved, keep serving where safe and qualify that form before proceeding; do
not install 0.1.21 as a bridge.

Keep every supported form and its test while a skipped release or dormant
home can present it. Remove a repair only when unreachable by construction
or after an explicit announced support break with a supervised direct import
and a recognisable refusal. Elapsed time and a quiet writer prove neither.

Gate each candidate on synthetic snapshots of each form, interrupted and
repeated repairs, and direct disposable-host trials from the oldest supported
and previous releases, plus 0.1.22 initially and on writer changes, and
any new state or shutdown behaviour. See the issue's evidence
for the cases, costs and implementation order.

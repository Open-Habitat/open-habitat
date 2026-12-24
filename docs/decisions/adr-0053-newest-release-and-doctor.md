# ADR 0053: Install the newest release once and repair what is there

Accepted 2026-12-24 · @newest-release-and-doctor

The person approves the outage and interruption of work and hears the outcome.
Their administrator agent runs the newest verified release's `open-habitat host
upgrade` from outside `current`. **Upgrade calls doctor before reopening.**
There is no intermediate Habitat install and no separate command to remember.
This replaces [0051](adr-0051-upgrade-chain.md) and amends release selection in
[0029](adr-0029-installation-baseline.md) and [0045](adr-0045-release-mirror.md).

1. **Finish interrupted work first.** Under the host lock, consult the existing
   journal. Resume only with its verified owner, pinned inputs and approvals,
   even after a selector switch. Neither a newer release nor an inactive
   service proves completion. If the owner itself is broken, keep the fence
   and follow [stopped upgrade recovery](../operations.md#continuing-a-stopped-upgrade).
2. **Preview while serving.** The agent obtains the highest stable numeric
   version from official published releases. Offline, use the connected agent's
   dated selection and pins, never the mirror's choice. Verify the operator
   before execution, target inventory and archives, and independently match
   the observed source manifest, executable and retained writers to trusted
   publication digests. No fallback on incomplete publication, downgrade or
   replacement under the same version. Stage prerequisites before downtime.
   Check space, mounts, quotas, identities, selectors and home gates now.
   Resolve conflicts and local overrides while still serving. Show repairs,
   sharing effects and work at risk, including unknowns. Bind
   consent to this plan; recheck after notice and replan on drift.
3. **Change once.** Hold the maintenance lease, exclude removals, fence entry
   across reboot and stop affected writers. Prove closure independently of
   service status, including socket activation, or name what to restore.
   Recheck inputs before mutation. Journal the release-only site edit and selector
   switches before publication; resume at known endpoints only. Doctor repairs
   recognised managed state and reads it back. Preserve local settings. Only
   the broker assigns accounts; verify exact authorised changes against bindings,
   ledger and gateway state. Never infer ownership from a home or run home work
   as root.
4. **Prove service before entry.** Start behind the fence. Require preservation,
   correct running bytes, ready listeners and safe worker routing before recording
   acceptance and opening. Otherwise stay closed. Report service, pending homes
   and any separate policy changes to the agent. A healthy repeat changes nothing.

`doctor --host` shares the read-only host checks. Explicit `--repair` follows
these same approval, journal, owner and resume rules without changing release.
Never start a repair alongside an unfinished operation.

Each finding gives structured, secret-free observations, scope, serving state,
effect, exact safe next command and verification command.
For an unfamiliar override, show the comparison and let the agent reconcile it
and preview again. Judgment cannot waive an identity conflict or missing proof.

## Why not wait for the next login?

A dormant person's supervisor can still write. Resolve old pending gates with
their original owner **before** switching, even for an urgent fix. Show each
blocker and the exact retry command. The agent uses the recorded owner with
approval covering that person's work; native gates run as the bound UID.
For the direct switch, have the target Taskfleet survey and apply the same
`run upgrade-home` plan. A qualified schema-3 home goes directly to 5; a home
that already has format 4 keeps its writer. Preserve original writers, links
and paths through pruning; never copy runs. Defer only a new admission with proven
continuity, a durable block on new launches and a retry receipt. Tell both the
person and agent; retry under the selected owner without another outage.
Waiting for login instead could strand workers or admit incompatible writes.

Keep repairs for skipped releases and dormant homes without a time limit.
For pre-schema-3 writers the agent must first drain them, prevent their return
and qualify records with native tooling. Unknown forms need qualification,
not a bridge release. For a bad build warn and publish a higher fix. Until then
it remains installable. No withdrawal service, automatic rollback or takeover
of a stranded operation.

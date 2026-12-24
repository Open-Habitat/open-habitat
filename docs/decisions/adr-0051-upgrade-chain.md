# ADR 0051: Approve the route once and skip withdrawn releases

Superseded in full 2026-12-24 by [ADR 0053](adr-0053-newest-release-and-doctor.md). The route, repair edges and withdrawal service below are historical, not implementation work.

**Give the host administrator one `open-habitat host upgrade --to vX.Y.Z`
command.** Show every stop before asking for approval. Run each successor's
own upgrade, with its own checks and maintenance window. If a release breaks
ordinary work, withdraw it immediately. Publish one fix tested both from the
broken release and from the release just before it.

Suppose A → B → C shipped, C is withdrawn and D fixes it. A site on A sees
**A → B → D**. A site already on C sees **C → D**. Until D ships there is
no route through C. Do not offer B as a substitute for the requested target.
No version arithmetic, automatic choice of “latest”, or rollback.

## Withdrawal must work before the fix ships

Keep release bytes immutable. Publish a small `status.json` on a dedicated
`release-status` branch of the official product repository. Restrict updates
to the release maintainers through the release publisher, disallow deletion
and force pushes, and require validation against the previous snapshot. This
uses the same GitHub trust as [release downloads](../operations.md#download-and-verify-a-release),
without introducing a signing key. A note in release prose can warn people
but is too easy to omit or edit. A successor manifest alone says nothing to
someone downloading C before D exists.

- The versioned snapshot names the repository, a strictly increasing revision
  and one record per tag with its immutable per-platform manifest hashes and
  explicit `available` or `withdrawn` status. Withdrawal adds a public reason
  and time and is permanent for the whole tag. No removals or identity edits.
  Seed supported history from verified releases; unknown is not available.
- The operator tool reads the current branch head directly from the trusted
  GitHub API over TLS without a cache, then reads the file at that commit.
  Pin commit and file SHA-256 in the run evidence. Strictly validate the
  schema, identities and hashes against release API metadata. Retain the last
  trusted snapshot on the host; reject regression, conflicting revisions,
  lost records or reversed withdrawals. Missing, malformed or unreachable
  authority blocks a new step. No fallback to release notes or a local flag.
- A mirror can withhold files but cannot grant or revoke permission. A fake
  withdrawal from it has no effect; a missing record at the authority blocks
  use rather than clearing a withdrawal. Compromise of the trusted publisher
  or GitHub is outside this guarantee: it could deny updates or mislead a
  first-time reader. Status alone can never authorize a new transition.
- Recheck at preview, execution and immediately before handing each step
  to its maintenance owner. Repeat after any wait before handoff.
  Compare the relevant records, not just the snapshot revision:
  unrelated publications do not invalidate approval. A changed route needs
  a new preview. Never offer, select or count a known withdrawn destination
  as success, including an explicit target or a request for the current tag.
  A withdrawn installation may be a **source** only.

For an isolated host, a connected operator obtains current status and release
metadata and hands them over separately from the mirror as in
[ADR 0045](adr-0045-release-mirror.md). Bind each status read to a fresh
host challenge for that check over the trusted administrator channel; never
accept an old bundle as proof of freshness. The operator, not a checksum,
vouches for that live read. A fully disconnected site can stage verified
bytes but cannot start a step. Keep delivery outside the single-step engine:
the new coordinator can fetch directly or use the operator handoff. No new
network dependency inside a fenced upgrade.

Withdrawal is not instantaneous revocation of running code. A release can be
withdrawn after the last check, even while it serves. Recheck on completion
and resume. If that happened, report the actual state and require a verified
repair route, not a successful stop there. A retry of an open operation
is recovery, not permission to start another step. Never strand a closed site for a
network check or redirect an open journal to the fix. Older binaries cannot
enforce this policy retroactively. Update the download guide to check status
before running any downloaded operator, including the coordinator itself.

## Only a repair may have two incoming routes

Keep the strict schema-2, upgrade-protocol-1 reader for ordinary releases.
Add upgrade protocol 2 for repairs: one successor `product` inventory and
exactly two named sources, `withdrawn` (C) and `before` (B). Each carries
version, manifest SHA-256 and predecessor binary SHA-256 for this platform,
as in `ReleaseUpgrade`. Reject mixed shapes, repeats, self-links, wrong
platforms and unknown protocols. Authenticate C's manifest as data and prove
that its sole ordinary predecessor is exactly B. Require C withdrawn and B
available. No arbitrary second source, overlapping repairs or inference from
a gap in numbering. If these conditions fail, block rather than guess.

Match the installed generation against all three fields, not just `current`
or the editable site declaration. Persist the selected source in the step
plan and journal; the owner uses that selection even after the switch. The
fix must perform and verify any migration C would have done from B, including
its prerequisites. C's code need not run on B. An already installed C must
still pass the ordinary predecessor checks. A damaged installation or a
half-finished switch is a recovery problem, not another accepted source.

## Plan backward, run forward

Run a verified chain-capable operator outside the services being replaced,
from a stable root-owned path. Use `--site /etc/open-habitat/site.json`
with `--to vX.Y.Z --dry-run --json`, then the same target and site with
`--approved-plan <chain-id> --approve-maintenance --output=jsonl` and the
approved timing and interruption options. No prompt or browser authority.
The administrator does not edit the site for each hop.

1. Inspect open operations first. Otherwise start at the requested tag for
   the host platform. For each authenticated manifest follow its exact
   predecessor until it matches installed evidence. At D choose C **only**
   if installed now; otherwise follow B. Reverse the result. Reject missing
   links, cycles, conflicting pins, unsupported owners or an unmatched start
   before any site change. An available exact match returns `no_change`.
2. Fetch the entire selected route into private staging. For every step
   independently check the immutable release, tag, platform, GitHub asset
   sizes and SHA-256 for manifest and package before parsing or extracting,
   then verify the product inventory, binary links between steps and existing
   profiles' archive sets. Follow `archive_release` directly to the pinned
   immutable asset, never to another upgrade. Reusing verified archive bytes
   hosted at C does not install C. Check space for the whole route and surface
   release-specific preparation, including any old writers that must stop.
   Do not overwrite live incoming files during preview.
3. Show each source, destination, skipped release and reason, checks, expected
   interruptions and each countdown. Bind the chain ID to machine, initial
   installation and broker evidence, site and protected inputs, ordered
   transitions, verified content, relevant statuses and approved effects.
   Distinguish checks possible now from those requiring the next live site.
   A future broker token or work inventory cannot be predicted.
4. Serialize coordinators. Before each step check the previous receipt against
   live state, preserve all non-release settings, and deliver only that step's
   inputs and `site.release` atomically per file under a recoverable staging
   record. Obtain a real successor preview **now**. Only delegate its exact
   plan ID if it matches the approved step and effects. New interruption
   permission, changed inputs or failed checks stop the run; never invent an
   approval. Preserve normal locking, removal exclusion and maintenance rules.
   Stage, then invoke the returned absolute `owner_binary` with that ID.
   Require completed operation, preservation, health and release readback
   before advancing. One approval does not mean one outage.

## What retry means

Keep a root-only durable chain receipt outside rotating generations. Before
side effects record the approved route, step index, input pins and delivery
intent; save the child plan, approvals and owner before maintenance. Record
operation ID when known and checkpoint each verified completion. On rerun
reconcile with the owner's journal and live generation, including a crash
between child completion and checkpoint. Never repeat a completed switch or
assume that a changed selector proves success. Refuse competing plans while
a child is open. An unchanged retry uses the original approval.

Stop on the first failure. Report the last verified release, actual serving
or fenced state, failing step, owner, operation and next action separately.
Before shutdown the last good release normally serves. After quiescing it is
only a checkpoint: the site can remain closed. Continue the same owner with
unchanged files and proof as in [stopped upgrades](../operations.md#continuing-a-stopped-upgrade).
A completed switch with a failed post-check needs that check repaired and
repeated, not another switch. Never restore an older account database or
change owners to get past a failure.

## Release operations

- **Withdraw C:** require an explicit tag, expected manifest pins and public
  reason. Verify the published identity, compare and swap the status branch
  against the observed head, read back and report the revision. Repeating
  the same withdrawal is harmless. Preserve assets and add a human warning.
  Do not wait for D. Block normal cuts through C.
- **Cut D skipping C:** name C explicitly, derive B from it, independently
  verify both packages and manifests on both architectures. Keep one runtime
  comparison base separate from the two upgrade inputs. Build one candidate
  per architecture. Extend descriptor generation, cut validation and
  `release-gate.json` to record both source identities and results. Require
  a passing transition gate for each source on each architecture and two
  separate production upgrade rehearsals on the rehearsal platform, B → D
  and C → D, against the same candidate bytes. Bind each receipt to source,
  platform and candidate digests. Missing, failed, swapped or waived evidence
  blocks publication. Do not infer the shortcut from two adjacent tests.
- Recheck status before publication. Publish and verify immutable assets
  before adding `available` by conditional update. A race or failed status
  write leaves an unlisted release unusable until reconciled. The next
  ordinary release names only D.

## Delivery and proof

Estimate **15–23 engineering days**, including publisher and operator changes,
excluding waiting for live rehearsal capacity. In order:

| Issue | Days | Evidence before moving on |
| --- | ---: | --- |
| @release-withdrawal-status | 3–4 | Withdraw before a fix; reject missing, replayed and mirror-supplied status, including offline. |
| @upgrade-repair-edges | 4–6 | Exercise both architectures and both starts; reject invalid pairs and fail publication with either receipt missing. |
| @upgrade-chain-plan | 3–5 | Mix protocols, corrupt a late package, break an archive reference, introduce a cycle and withdraw after preview. No live changes. |
| @upgrade-chain-resume | 5–8 | Kill the coordinator at delivery, countdown, selector switch and checkpoint. Retry twice; test drift and competing work. |

On disposable hosts run A → B → D and C → D with synthetic accounts, sessions,
secrets and views. Verify preservation and start a new conversation after
upgrade. Inspect process history to prove C never ran on the first route.
Fail the second step before and after shutdown and check that availability,
continuation and final `no_change` agree with the host, not just the log.

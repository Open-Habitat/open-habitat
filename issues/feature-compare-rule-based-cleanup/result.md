# Which finished work can Habitat put away?

## Implemented for trial: advisory only

The experiment is off by default. Storage offers a preview and a separate
opt-in. After opting in, the daemon checks worktrees and shows advisory review
dates, Keep/Undo, Stop, and a start-page report. Dates start from observed
local facts, not from Git commit dates. Ignored and untracked files, live use
and known Taskfleet ownership (including terminal and preserved work) are not
candidates. The existing manual batch is separate and unchanged.

There is no automatic removal path. A pinned directory and a rename do not
exclude native writers with open handles, and neither a process scan nor the
Habitat workspace fence fills that gap. The advisory dates do not attest fresh
publication or continuous inactivity. No timer removes Git state, and no
pass creates a removal receipt; a vanished checkout is not counted as removed
by Habitat. Restore was built and tested separately with synthetic completed
receipts: it creates a fresh checkout from a retained branch, never reuses the
old path, and does not restore uncommitted local files or a Trash copy.

Before enabling automatic cleanup, prove exclusion or preservation of a late
native write through the final destructive step, recovery after interruption,
and every removal condition below. A pilot of this build should test the
review and Keep/Undo flows, not expect files or quota to disappear.

Evidence: focused Go worktree tests cover opt-in, late writes, Git and
Taskfleet blockers, and restore without overwriting a file. The new Go cases
also pass with the race detector. The synthetic browser journey covers
Storage, the workspace and the start page at 1440 and 390 CSS pixels; the
existing manual worktree cleanup spec is separate. Web type checks, lint,
focused units and contract validation passed. Independent review confirmed
that there is no removal path; its consent-race, native filter, restore
interruption and wording findings were addressed. The broader question of
native exclusion is still open, not a passed safety test.

## Design for automatic cleanup

Let each person opt in to removing
merged, published worktree **checkouts** after seven days. Keep the local
branch. After 30 days, offer to review hidden workspaces, never delete them
on a timer. Leave Taskfleet's checkouts to Taskfleet.

For example, a branch merged locally on Monday but pushed on Thursday starts
its week on Thursday at the earliest. If someone opens a terminal there on
Wednesday, the checkout stays. The first clear check after they finish starts
a new week. A workspace hidden on Monday stays on disk even after day 30.

## What the person controls

Put one switch in personal storage, off by default. Before enabling it, show
which checkouts would start waiting today, what stays and why, and that there
is no Trash copy. No retroactive sweep. Show the same due date and **Keep**
exception on the workspace's worktree row. Keep lasts until explicitly undone
for that checkout; undo starts a fresh week. Turning the rule off cancels
pending removals, not a removal already committed or Taskfleet's own cleanup.
Keep today's manual batch as a separate, confirmed action with its own scope
and branch consequences. Never turn a blocked row into a force button here.

Use the person's daemon, not a server-wide job. Check daily while running,
with staggered, bounded work and one removal at a time. On restart make one
fresh pass, never replay missed deletions. Show **not before**, not a promised
execution time. After a missed daily pass, clock uncertainty, changed target,
observed use, or incomplete safety check, start over at the next qualifying
observation. Invalidate the timer on managed opens between passes; daily
samples alone cannot establish continuous inactivity outside Habitat.
A busy writer defers the attempt; never delay someone's save to finish a sweep.

Keep only the consent, exceptions, first/last qualifying observations bound
to the exact target, and a bounded last-pass summary with reasons in private
per-user state. These facts cannot be reconstructed from Git commit dates.
Rediscover candidates from native state; a saved row never authorizes removal.
Unreadable policy or lost exception state disables automatic action. Never
backdate eligibility from file times. Show removed, kept, already gone and
needs attention separately; report estimated checkout size, not guaranteed
quota savings. Refresh actual storage usage after the pass.

**Archived workspaces.** Habitat hides a workspace; it archives conversations
separately (`workspace_manage_linux.go`). Neither is consent to discard files.
Start the review clock at first observed hidden state under the rule, reset on
unhide, and offer Show again, Keep hidden (dismiss until next hide), or Review
delete. Exclude hidden workspaces and their checkouts from automatic removal.
Review opens the existing workspace check, including last visible workspace,
linked checkouts, processes and sharing consequences. A linked checkout goes
to worktree review instead. Never infer a workspace deadline from an archived
conversation. A whole repository can contain local refs, stashes or other
people's shared conversations; restoring its files does not restore ended
memberships.

## What must be true at removal

`internal/daemon/workspace_worktrees_linux.go` already compares a batch listing
token, pins directories and re-observes each entry under a workspace fence.
Its manual **merged** means ancestry against a selected base, possibly local.
Ignored files don't make that row dirty, an ended run need not block it, and
removal can also delete a merged branch. Do **not** schedule that command.
Use its checks as a floor and require all of the following at qualification
and again for each due row:

1. **Same checkout.** Resolve from the person's current discovery and Git
   registry, not a browser path. Match repository, admin entry, checkout and
   parent identities, reciprocal Git links, branch, tip and base identity.
   Only an ordinary attached linked checkout, never the main tree, a workspace
   in its own right, a locked, missing or detached entry, mount, nested repo,
   submodule or container. No automatic pruning. Preserve the last workspace.
2. **No Taskfleet owner.** Read the complete native run and node inventory,
   including paths without repository metadata. Exclude live, waiting,
   interactive, stalled and resident workers between rounds, pending teardown,
   and even terminal or preserved matches. Show the owner and link to the run.
   Ambiguous path reuse, incomplete inventory or unavailable tooling where
   ownership cannot be ruled out means keep. Never infer release from a quiet
   pane, archived parent, branch prefix or zero unmerged count.
3. **Nothing unique.** Require the exact tip to be an ancestor of the intended
   distinct integration base **and** of its freshly verified published branch.
   A feature push alone, equivalent patch, stale remote-tracking ref or local
   merge alone fails. Use only an already authorized noninteractive remote
   read; missing mapping, rewritten branch, offline or failed verification
   means keep. No new credentials, prompt, push or silent remote selection.
   Recheck ancestry if the base advances; a normal advance containing the prior
   base need not restart the week. Reject changed tip, rewritten base, staged,
   unstaged, conflicted, untracked **or ignored** files, hidden index changes,
   in-progress Git operations, private refs and stashes. If a complete check
   isn't possible, keep. This deliberately leaves even large ignored builds
   for manual review: an ignored directory can also hold someone's only data.
4. **No use.** Check conversations, queued work and wakes, shares, file
   operations, terminal panes (including detached shells), editor documents
   across tabs including hidden panes, and own-UID processes with cwd or open
   files inside. Never close, save or stop anything. A process scan cannot see
   a browser buffer or prove VS Code has closed a document. Require positive
   lifecycle coverage for managed clients; lost contact is not a close. Where
   coverage is uncertain, show review only.
5. **Last check, not last night's decision.** Serialize with workspace writes,
   take the per-target fence, exclude new managed users of the target and
   repeat the checks on pinned handles. Compare policy generation, exception,
   deadline and identity again immediately before moving. A changed row is
   skipped, never replaced with a new candidate. Recheck after slow remote or
   filesystem work. A vanished checkout is already gone, not space reclaimed
   by Habitat.

## Removal and recovery

Do not walk a live path after a scan. Propose a same-filesystem, no-replace
rename into private per-user staging, with a durable recovery record **before**
the move. Verify the moved inode and repeat local checks there against the
pinned admin entry and original binding, including open handles, mounts and
content, before the first unlink. Keep the fence through cleanup. A rename
blocks new opens by the old name, not writes through existing handles. A
Habitat fence does not lock native Git, editors or Taskfleet. **Until safe
exclusion and revalidation are demonstrated, ship suggestions only.**

On mismatch before unlink, put back only the same object at a still-free
original name; otherwise preserve it and show recovery instructions. Never
overwrite a replacement. On crash reconcile the record and both identities
before further work; no blind retry. After any partial unlink, retain the
branch, stop and identify what remains for manual repair, not “restored”.
Remove only the matching admin entry after the checkout is gone. Never touch
another ref, remote, history or conversation. Full quota, unavailable staging
or inability to record recovery means skip, not a less safe fallback.

The grace week is the undo window. After success the person can recreate a
checkout from the retained branch while it exists, not restore its previous
local environment. A 30-day byte-for-byte copy would keep charging the same
quota for the largest part of the checkout. Staging is for interruption only.
`workspace_delete_linux.go` and `workspace_trash_linux.go` instead move a
whole workspace to Trash and can recheck before permanent deletion. Trash
still consumes quota; a full disk can even leave an unlabelled entry without
browser restore. Don't reuse that fallback for unattended work, expire Trash,
or shorten the grace period under storage pressure.

## Taskfleet boundary

Taskfleet 0.30+ can already discard a clean terminal non-resident checkout and
its recorded branch without declaring a merge. It checks both HEAD and the
recorded branch against locally available source, upstream or remote-tracking
refs, including patch equivalence. Stashes or private refs veto disposal.
Resident expiry is separate and keeps the branch. Run evidence and display
lifetimes are separate again (Taskfleet `docs/TERMINAL-RUN-HISTORY.md` and
`docs/STRUCTURED-PI.md`, revision `5e751baf`). Habitat neither mirrors that
proof nor retries discard, including on older installations. Refresh if the
supervisor wins a race; never count a planned discard as completion. **Keep**
only controls Habitat, so don't offer it on a Taskfleet row.

## Decisions for later review

- Approve the personal opt-in, seven-day checkout grace, retained branch and
  30-day workspace review rather than automatic workspace deletion. The cost
  of this conservative rule is that builds and worker leftovers may dominate
  disk usage even after a pass.
- Before implementation, agree whether the daemon may act without a live
  request, persist timing and recovery facts, coordinate editor lifetimes and
  verify publication in the background. Require a reviewed native-writer race
  and crash-recovery proof before enabling unattended unlink. No gateway,
  broker or other user's authority is proposed. Preparation remains pending.

## Prototype brief and live trial notes

Next round: synthetic personal storage and workspace views in Finnish and
English, desktop and narrow. Show off → preview → enabled, no candidates,
a due date with size, Keep/undo, and disabling with an imminent removal.
Contrast a locally merged but unpublished branch with a published one, an
ignored file, a detached terminal, an open buffer, a waiting helper and an
ended preserved run. Show hidden for 30 days beside an archived conversation.
Let the reviewer advance time, open a terminal just before removal and see
that row stay while another succeeds. Include offline verification, Taskfleet
already cleaned, full quota, and interrupted cleanup needing recovery. Ask the
reviewer which files will disappear, when space returns and what can be
recovered before revealing the result. No real delete controls in the mock.

No live trial or deployment in this round. After approval, use disposable
repositories on the test server: race a native write, path replacement and
resident resume against staging, interrupt on either side of the first unlink,
and compare quota before and after Trash versus removal. Check that replacement
files and the retained branch survive, and that another account sees nothing.

Design-only review: traced the manual batch, workspace deletion, Trash and
visibility paths at `09fa06541` against the native documentation above. No
runtime, daemon state, schema or UI changed, so project validation, issue
health and whitespace checks apply rather than product tests or independent
implementation review. `python3 scripts/validate-project-view.py`,
`issuectl doctor --json` and `git diff --cached --check` passed on the issue
changes. This does not establish that unattended deletion is safe.

## Prototype round 1

`design-system/prototypes/rounds/2026-12-21-worktree-siivous-1/`; its `NOTES.md`
has the comparison, host assumptions and questions. Awaiting the maintainer's
choice, so preparation stays pending.

The axis is when Habitat talks to the person, and so what silence means:

1. **Kertoo jälkeen**: removes after the week, then reports. Silence removes.
2. **Varoittaa ennen**: one weekly batch, announced the day before and
   postponable. Silence removes.
3. **Kysyy**: a checklist the person confirms. Silence keeps everything.

Recommendation: 1, shipping 3 first until the native-writer race and crash
recovery proof required above exists. The mock also shows the cost of the
ignored-file rule: its synthetic data frees 544 MB and leaves 7.4 GB. Open
questions: the direction, whether known rebuildable directories may ever
qualify, and whether recreating from the branch is enough recovery.

Finnish only; English follows for the chosen direction. Build with
`node design-system/prototypes/build-round.mjs rounds/2026-12-21-worktree-siivous-1`
(untracked `design-system/prototypes/dist/2026-12-21-worktree-siivous-1/offline.html`).
Captures at DSF 2 are in `/var/tmp/agent-keep/2026-12-21-worktree-siivous-1/`.

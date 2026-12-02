# Person removal and host upgrade exclude each other: implemented

As decided in the item, the corner case gets no special handling. Instead the
two operations exclude each other.

**A removal waits for an upgrade.** While the upgrade fence
(`entryfence.UpgradePath`, present or unreadable) exists, the broker's
removal sweep (`Writer.RunRemovals`) returns before it opens the ledger (opening
the ledger can write the watermark). It checks the fence again before each
subject, because an upgrade can begin while a sweep is running. So no removal
starts, and an interrupted one does not advance; the journal logs
`broker_guard` with `removal_upgrade_deferred`. A removal schedule or cancel
request that reaches the broker meanwhile gets `host_busy`. Removals start
again on the broker's normal hourly check once the upgrade has been accepted
and its fence removed. The production broker wires `UpgradeFenced`; other
writers (tests, hosts without upgrades) are never fenced.

**An upgrade refuses while a removal is under way.** A removal is under way
once it has entered its data stage (`removing`). `provision.InstallationState`
now lists these as `removing`. `BuildUpgradePlan` reports `upgrade.removal` as
`removal_in_progress`, which makes the plan unapprovable, so both the preview
and the real run (which re-plans before it begins) refuse. A removal the
predecessor broker starts during the announced countdown is caught at the
deadline: the run refuses with `upgrade_removal_in_progress` and withdraws the
announcement before anything closes or any journal operation begins. A
removal that is only scheduled does not block. It waits for the upgrade, as
above.

Both rules are documented in `docs/operations.md` (named-release upgrade and
person removal).

## Verification

- `./scripts/test-focused.sh --area go` for `./internal/provision`,
  `./internal/host` and `./internal/cli`: passed (under `umask 077`).
- `TestRemovalWaitsForAHostUpgrade`: a removal that falls due during the upgrade
  does not run, and the admission, ledger and head stay byte-identical. A removal
  request is refused with `host_busy`. After the fence the sweep runs the
  data stage. A removal held in `removing` shows as under way, is not advanced
  under a newly published fence, and completes afterwards. A scheduled removal
  is not under way.
- `TestUpgradeRemovalStartedDuringTheLeadRefusesBeforeClosing`: a removal
  under way at the countdown's deadline refuses the upgrade, even with
  interruption approval. No operation begins, the schedule is withdrawn, and
  the same approval upgrades once the removal has finished.
- `python3 scripts/validate-project-view.py` and `git diff --check` passed.

## Review

Independent `/llm-review` (finder claude-fable-5-2, verifier gpt-6-astra)
plus `/assess-findings`; the risk is high because the change touches broker
admission and ledger state and the upgrade's authority path. Both confirmed
findings for this issue were fixed:

- **A resumed upgrade skipped the removal check.** An operation that had begun
  but never reached `quiescing`, resumed with `--immediate`, skipped the
  removal check. The check now runs before every stop that has not closed
  anything yet, fresh or resumed (test
  `TestUpgradeResumedBeforeTheStopRefusesARemovalUnderWay`). The CLI's
  refusal also no longer tells the operator to take a fresh plan when an
  operation has already begun.
- **A removal could enter its data stage after the fence appeared.** A sweep
  that had passed its fence check could still start a data stage after the
  fence was published. The transition into `removing` is now refused under the
  broker's ledger lock while the fence is published (test extended).

## Decisions for later review

- **"Under way" means the data stage (`removing`).** The alternatives were to
  also count a due-but-unstarted removal, or a close-out held with a reason. A
  removal before its data stage is pending in the sense Jari's decision uses;
  it now waits for the upgrade instead. Consequence: a removal held in
  `removing` (for example `files_remain`) blocks upgrades until the hold is
  resolved. The refusal says so.
- **Removal requests during the fence are refused, not queued.** The gateway is
  closed during an upgrade, so in practice only a stale request reaches the
  broker. `host_busy` reaches the admin CLI as the generic `access_refused`.
  No new browser contract code was added.
- **Removals resume on the normal hourly schedule**, with no kick at fence
  removal. The brief asked for "its normal schedule", and a kick would need
  host-to-broker signalling that does not exist.
- **The broker's startup `RecoverRemoval` still runs under the fence.** It only
  completes a binding drop that a crash split between its ledger and watermark
  writes; the broker would refuse to start without it. Such a split also makes
  the upgrade's proof capture fail before anything is compared.
- **The window between the upgrade's last check and fence publication**
  (begin, lease, prepare and the first advance; milliseconds) is not closed by
  a lock. A broker from this release refuses to start a data stage once the
  fence exists, but a predecessor broker built before this change does not. A
  removal started in that window is captured by the proof as it stands after
  the stop, and the successor does not advance it under the fence, so
  preservation still holds. Its bad case is a stop that lands between home
  deletion and the binding drop: the next stop's `MaintenanceIdentities`
  cannot verify that binding. The alternative is to publish the fence first
  and then check removals under the broker lock, withdrawing the fence if one
  is found. That would change the rule that an operation still at `started`
  has closed nothing, so the review assessment dropped it as rare.

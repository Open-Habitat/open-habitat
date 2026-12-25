# Direct installation trial: installed-host entry point and runbook

**Tagged build only.** `GOFLAGS=-tags=newest_release_trial` adds `host upgrade --direct`; the untagged build, publication, delivery, help, operator guide and release gates are unchanged. No installed host, distinct UID, systemd boot, cloud host or account was used.

## What changed

- **One tagged entry point.** `open-habitat host upgrade --direct` selects the highest stable numeric release from the official release list (or an explicit `--metadata-dir` plus `--selected-at` dated handoff and `--asset-dir`), verifies the publication pins, the installed source manifest/executable/writers, the target manifest/package/archives and the executing target binary, stages the target generation and runtime payloads while the source serves, previews work, sharing effects, packages, space, doctor findings and every home, then runs the existing countdown, journal, fence, closure, doctor repair, switch, home admission, proof and open sequence. It reuses the installed immutable owner and the target generation's managed Taskfleet guard and legacy shim.
- **The state earlier slices left as fixtures.** Target generation staging now authenticates the product package into the generation layout, checks staging/journal space, observes packages and runs the read-only apt simulation before downtime, and keeps all payloads. On the installed host the retained writer inventory is authenticated from every installed generation manifest and both retained link names; an unqualified link blocks. Home scope comes from committed broker bindings (including dormant accounts), each home's mounted identity binds the declared home UUID, account, uid/gid and home inode, and a bound-UID layout probe chooses the authenticated 0.28.1 source only for legacy schema-3 homes. Older pending receipts report their recorded owner retry instead of being ignored or cancelled. A new account after the preview changes the work/binding digest, closes the unchanged intent before the fence (source keeps serving) and asks for a fresh preview.
- **Managed launch guard.** The target guard refuses launches without a root-owned installer decision inside a direct switch window (`closed` mode): a pending home reports its exact retry, an account added while closed has no decision, and a done decision plus the bound-UID `.habitat-admitted` marker admits retained-writer homes. After acceptance the mode opens so later accounts initialize normally.
- **Released Taskfleet 0.36.0 in tests.** `TestTrialNativeUpgradeHome` now takes the released 0.36.0 executable (`OH_TEST_TASKFLEET_0360`), and `TestTaskfleetUpgradeFiveNative` prefers it as the released successor router. No scratch Taskfleet target build is required.

## Proof and limits

- Tagged focused checks passed under `umask 077`:
  - `TMPDIR=<scratch> GOFLAGS=-tags=newest_release_trial ./scripts/test-focused.sh --area go --go-package ./internal/host`
  - `TMPDIR=<scratch> GOFLAGS=-tags=newest_release_trial ./scripts/test-focused.sh --area go --go-package ./internal/cli`
- Untagged focused checks passed for the same two packages; the untagged CLI rejects `--direct` and its help is unchanged.
- Native fixture with the released Taskfleet 0.36.0 executable passed: `TestTrialNativeUpgradeHome` with `OH_TEST_TASKFLEET_0360=<released 0.36.0 amd64>`, `OH_TEST_UPGRADE_HOME_RELEASES=<verified releases tree>`, `OH_TEST_UPGRADE_HOME_SYSTEMD_STUB=<user-manager stub>`; it exercised `run upgrade-home` on fresh, legacy schema-3, isolated-4, earlier/previous isolated-5, live-worker and waiting-resident homes.
- New tests fail without the new code: synthetic product package extraction and architecture/symlink refusal (`TestTrialDirectProductExtraction`), offline metadata/asset directory validation (`TestTrialDirectAssetDirectoryAndMetadata`), deterministic plan/nonce binding including home plans, effects and journal salt plus empty-approval dry-run/live agreement (`TestTrialDirectDeterministicPlanBinding`), home layout probe (`TestTrialDirectLayoutProbeAndMarker`), bound-UID admission marker replacement without symlink following (`TestTrialDirectAdmissionMarkerScript`), the installed guard's open/closed/pending/done/foreign-router decisions (`TestTrialDirectManagedLauncherAdmission`), and tagged CLI flag/help contract (`TestDirectUpgradeTrialFlagsAndHelp`).
- Independent Claude reviews (`claude-fable-5-2`, finder call `07e4e1d00d7d4eca8f00532635e355fe`, thread `e1ba34ba-7f29-4e8c-a655-3d6c9c604976`; verifier call `2dbf2194f8a944d38cd79410d200cd01`, thread `1cf20cde-19f4-4927-bddd-26938dee8bfb`) found defects in the first commits. All were fixed and the checks above rerun: preview approval when no `--approved-plan` is given, stable online dated selection, scanning past unrelated trial receipts, removing the announcement receipt and user-unit list from the work digest, descriptor-dup double-close, `--direct` in the retry command, preview-created admission mode `open`, nonce bound to home plans/effects/journal salt, legacy/schema-4 retention link publication, reused target `site.json`/unit verification and refresh, staging under the operation lock, machine identity from `/etc/machine-id` rather than the boot id, reading a stored source site without requiring the old formatted bytes, publishing target generation policies before target activation, reporting blocked previews with their findings, allowing a stale done grant in open mode after a later non-direct upgrade, propagating the admission-open failure, CLI direct-only flags, guard script argument/field checks and cleanup, spool directory fallback with its space check, and tests including the bound-UID marker against real Taskfleet 0.36 output and the installed guard decisions. A third verification call (`51dbccdbcb3548cf8589977a6155bac5`, thread `a2ff2730-ebec-4492-a381-f5a0f0fb2d95`) confirmed the four blocking findings fixed and led to deriving the stored source site from the target, allowing a completed repeat after an unrelated host apply, reporting an already-closed `precondition_changed` operation as replan-required, and binding the machine identity only to `/etc/machine-id`.
- Not proved here: no root installed host was available, so real systemd closure, socket activation, reboot, distinct UIDs, apt transactions, storage quota/mount replacement, the stopped iron move, live Taskfleet workers through a real switch, the guard script as an installed user, or arm64 hardware were not exercised. No test calls `DirectUpgrade`, `trialPrepareStored`, `trialActivate` or `publishPendingGrants` end to end; the tests cover the staging, metadata, plan/nonce, marker, guard, machine-identity and journal helpers plus the real Taskfleet 0.36 home upgrade and the existing synthetic switch driver. The direct end-to-end path is therefore fixture- and unit-level only; the next worker's disposable-host trials are the qualification gate.

## Decisions for later review

- **Stage the target under the host operation lock while serving, including preview.** The Taskfleet dry-run plan authenticates the target executable at its installed path, so the target generation must exist before the preview can prove homes. Only private payload/generation paths change; selectors, services, packages and site bytes do not. Alternative: preview against a temporary binary and stage later, rejected because the preview would not authenticate the exact retained path and payload; staging without the lock rejected because payload collection assumes serialization.
- **Derive the home-plan nonce deterministically from the approved inputs.** This keeps the dry-run and live plan IDs equal without an additional mutable host file, while any changed source/target/site/work/doctor/effects produces a different approval. Alternative: persist a random nonce file, rejected because it adds a second state store to keep consistent across dry-run and owner invocation.
- **Repair recognised managed units against the source expectation before publication; verify target readiness after target activation.** A skipped release can change managed unit policy, and checking the target's new unit before target activation would deadlock a legitimate upgrade. The existing doctor repair still repairs only exact recognised legacy variants; target structural acceptance still has to pass before opening.
- **Keep installer launch decisions in `/var/lib/open-habitat-taskfleet-admission`, create it with mode `open` on preview, and still publish `.habitat-admitted` as the bound user after native done.** A preview must not switch managed launches off before a switch window exists; the fence publishes `closed` and pending grants at quiesce. The guard already enforces the marker for retained predecessor writers; writing it as the bound UID preserves the no-root-home-work rule. Alternative: remove the marker check from the guard, rejected because older retained guards and existing tests rely on it.
- **Bind home identity to the declared home UUID, committed account and home directory inode/mode; not the per-boot mount ID.** The token must survive a reboot while fenced. The storage check separately proves the mounted filesystem matches the declared UUID, so a replaced mount or replaced home directory changes the identity.
- **Choose the legacy source writer only from the authenticated inventory after a bound-UID layout probe.** A home can select only among installer-authenticated writer paths; it can never add a writer. Ambiguous or missing 0.28.1 retention is reported as an unqualified origin and blocks.
- **Previous pending receipts are reported with the original owner's exact retry and are never cancelled or taken over.** The direct driver does not synthesize a new admission for an old owner's unfinished gate.
- **Bind the observed work census into approval, excluding only the advisory notice receipt and left-running user-unit list.** ADR 0053 asks that work be bound to consent and drift replanned before the outage. Alternative: bind only account scope and leave active turns to the interruption flag; rejected because the task asks work at risk to be bound, but it means a turn that ends during the countdown withdraws before any outage and needs a fresh preview rather than silently carrying the old plan.

## Trial worker runbook

Use disposable hosts only and synthetic/example identities in any evidence. Keep the public-text rule: no installer repository, host or customer names in committed evidence.

### Build the tagged candidate for both architectures from one commit

From one clean commit pushed on a candidate branch, on an amd64 builder and an arm64 builder (or with a native arm64 runtime cache for the arm64 target):

```sh
commit=$(git rev-parse HEAD)
export GOFLAGS=-tags=newest_release_trial
./scripts/prepare-release.sh --version <candidate-version> --target linux-amd64 \
  --output /var/tmp/candidate-amd64 --gate ungated --remote origin --branch <candidate-branch> \
  --runtime-cache /var/tmp/runtime-cache
# on an arm64 builder or with its native cache:
./scripts/prepare-release.sh --version <candidate-version> --target linux-arm64 \
  --output /var/tmp/candidate-arm64 --gate ungated --remote origin --branch <candidate-branch> \
  --runtime-cache /var/tmp/runtime-cache
```

`GOFLAGS` is inherited by the packaging build, so both packages carry the tagged binary. Confirm `bin/open-habitat version --json` in both packages reports the same commit and version, and keep both packages and their manifests/archives from that one commit.

For the trial's offline handoff, stage a root-owned directory on the host with the guide layout:

```
/root/release-inputs/
  metadata/<tag>.json      # strict release API object for every tag in the handoff
  assets/<tag>/<asset>     # release-linux-<arch>.json, open-habitat-<version>-linux-<arch>.tar.gz,
                           # and every archive at its explicit source tag
```

The target record uses the candidate tag (numeric `vX.Y.Z`), `draft: false`, `prerelease: false`, `immutable: true`, a `published_at` before `--selected-at`, and `digest: "sha256:<hex>"` plus `size` for every asset. Keep the official metadata for the installed source tag and every archive source tag in the same directory; never let a mirror choose the tag or digest. If the candidate is available as an immutable official release, omit `--metadata-dir`, `--asset-dir` and `--selected-at` and let the host fetch the official list and assets.

### Commands on the host, in order

Extract the candidate package into a root-owned non-writable directory, then run from that directory as root:

```sh
cd /root/candidate/open-habitat-<candidate-version>-linux-<arch>

# 1. Preview while serving. Prints exit 0, outcome "planned", approvable true,
#    a 64-hex plan_id, target release, checks (space/packages/release),
#    work, actions, doctor findings and taskfleet_homes preview states.
./bin/open-habitat host upgrade --direct --site /etc/open-habitat/site.json \
  --metadata-dir /root/release-inputs/metadata \
  --asset-dir /root/release-inputs/assets \
  --selected-at <2026-01-02T03:04:05Z> --dry-run --json

# 2. Stage the target generation while still serving. Prints outcome "staged"
#    and plan.owner_binary = /opt/open-habitat/generations/<target-digest>/open-habitat.
#    No outage, no active operation journal, source still serving.
./bin/open-habitat host upgrade --direct --site /etc/open-habitat/site.json \
  --metadata-dir /root/release-inputs/metadata \
  --asset-dir /root/release-inputs/assets \
  --selected-at <2026-01-02T03:04:05Z> \
  --approved-plan <PLAN_ID> --approve-maintenance --output=jsonl

# 3. Run the exact installed owner binary with the same plan and approvals.
#    It announces the countdown (progress "announced" with deadline/schedule),
#    then quiescing -> activating -> verifying -> verified -> result
#    outcome "upgraded" with operation.id/owner_generation and taskfleet_homes
#    ("activated", or "pending" with a retry). Add --approve-interruption when
#    the preview reported interruption_required.
/opt/open-habitat/generations/<target-digest>/open-habitat host upgrade --direct \
  --site /etc/open-habitat/site.json \
  --metadata-dir /root/release-inputs/metadata \
  --asset-dir /root/release-inputs/assets \
  --selected-at <2026-01-02T03:04:05Z> \
  --approved-plan <PLAN_ID> --approve-maintenance --output=jsonl

# 4. Healthy repeat (no outage). A deferred home is retried without another
#    outage; the result is "no_change" and taskfleet_homes shows "activated".
/opt/open-habitat/generations/<target-digest>/open-habitat host upgrade --direct \
  --site /etc/open-habitat/site.json \
  --approved-plan <PLAN_ID> --approve-maintenance --output=jsonl

# 5. Read back the serving host: ready true, serving gateway_active_unfenced.
/opt/open-habitat/current/open-habitat doctor --host \
  --site /etc/open-habitat/site.json --json
```

A pending home refuses new managed launches with `taskfleet_home_admission_pending` and `details.retry` naming the exact owner command; its refusal also appears in the result's `taskfleet_homes[].reason` and `taskfleet_retries`. Never remove `.worker-admission-inhibited`; repeat the printed retry or the original owner command above.

### Receipts and state

- Operation journal: `/var/lib/open-habitat/host/active.json` and `<operation-id>.json`; the exact switch inputs/endpoints are in `<id>-trial-switch.json`, with `<id>-upgrade.json`, `<id>-upgrade-proof.json` and `<id>-upgrade-accepted.json`.
- Installer launch decisions: `/var/lib/open-habitat-taskfleet-admission/mode` (`closed` while the fence is active, `open` after acceptance), stable `<uid>.json` grants (state, failure reason, retry), `<nonce-hash>.json` Taskfleet v1 plans and `<operation:uid-hash>.status` receipts.
- Taskfleet homes: `~/.taskfleet/formats/5/.habitat-admitted` and Taskfleet's native `~/.taskfleet/upgrade-receipts/`.
- Installed releases: `/opt/open-habitat/generations/<source-digest>` and `<target-digest>`, `/opt/open-habitat/payloads/`, links `current`, `core`, `profiles/*`, `taskfleet-legacy`, `taskfleet-schema-4`.
- Fences: `/etc/open-habitat/maintenance`, `/etc/open-habitat/upgrade-closed`, `/opt/open-habitat/upgrade-closed`.

### Resume after reboot

- **Before step 2, or after a `staged` result:** no active operation and no fences; the predecessor serves. Reboot is safe. Repeat the preview (the plan may change after boot) and start again; only the idempotent target generation remains.
- **During the countdown, before the stop:** no active operation yet; the predecessor still serves. Reboot withdraws the schedule. Run the preview again and use the fresh plan.
- **Operation `active.json` is running (`started`, `quiescing`, `activating`, `verifying` or `verified`):** the fences and maintenance marker are present and entry must stay closed. After reboot, do not remove fences or run another binary/plan. Run the recorded owner generation with the original plan:
  ```sh
  /opt/open-habitat/generations/<owner-generation>/open-habitat host upgrade --direct \
    --site /etc/open-habitat/site.json --approved-plan <ORIGINAL_PLAN_ID> \
    --approve-maintenance --output=jsonl
  ```
  The stored switch is found in the journal, so no metadata handoff is needed; the same owner resumes endpoints, repairs doctor state, applies pending homes, verifies and opens. While fenced, no new launch is admitted.
- **Operation completed with a pending home:** run the same owner command above; it returns `no_change` and retries the pending home without another outage. The site was already opened after proven continuity; only that home's managed launches remain blocked until its retry returns `done`.
- **Completed operation and healthy site:** rerun returns `no_change` and touches nothing.

### States the fixtures cannot show (the trial worker's checklist)

1. Real systemd units, socket activation and cold-boot gate while entry is fenced; closure proven from kernel sockets, cgroups and fences, not service status.
2. Reboot at each journal phase, including mid-rename of site/selector `.next` endpoints and after durable acceptance before open.
3. Real distinct UIDs and private groups for two or more people, including a dormant/revoked account and a home whose mount or ownership was altered between preview and closure.
4. Real apt simulation, package install, disk/space exhaustion and journal/filesystem mount errors under the host lock.
5. The stopped iron move from the gateway account to `open-habitat-iron`, gateway group membership and its unit ordering, plus optional Chrome policy as an advisory finding.
6. Real Taskfleet 0.36.0 `run upgrade-home` on live workers, waiting residents, empty homes, legacy schema-3 homes from a skipped release, isolated-4 homes and prior isolated-5 homes, through pruning and after reboot; an older binary that cannot read the trial receipt must still keep its old work alive.
7. The installed guard and legacy shim enforcing pending/retry and done decisions from `/var/lib/open-habitat-taskfleet-admission`, including a new account created between preview and closure and a deferred home beside an admitted one.
8. A prior pending admission receipt from an older owner, refusing a new switch until the original owner finishes it, and exact retry command visibility to both person and agent.
9. Public link/view sharing effect in the approved plan, person removal refusal, and an interrupted operation with competing plan/owner.
10. arm64 hardware, real owner binary invocation outside `current`, and a published immutable candidate release versus the offline dated handoff.

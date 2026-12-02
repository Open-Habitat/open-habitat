---
created: 2026-12-02
updated: 2026-12-02
type: bug
status: fixed
priority: high
provenance: other
provenance_detail: Observed during authorized named-release installation; sanitized operational report
source_ref: taskfleet:01m8t8qfz7m5k74s06yp8fbg9a/companion-upgrade-preservation
originating_run: 01m8t8qfz7m5k74s06yp8fbg9a
originating_run_kind: spinoff
lane: upgrade-preservation
lane_seq: 1
preparation: ready
closed: 2026-12-02
---

# First companion allocation makes the named-release upgrade reject its own preservation proof

## Description

A named-release upgrade from v0.1.10 to v0.1.11 on an existing two-person installation stopped in `verifying` with `recovery_required`, leaving entry `verified_closed` and the operation running at sequence 4. The successor broker's first start allocated secrets companions for the existing people. The upgrade's preservation proof still requires the exact broker-state token captured before those allocations, so it rejects the successor's own legitimate migration.

## Observed evidence (installation-neutral)

- Authenticated predecessor/successor and all 19 upgrade-preview checks passed; bootstrap returned `staged`.
- The owner announced the normal 120-second maintenance window and reached activation.
- Before broker startup: ledger/head generation 3, no companion UIDs.
- After startup: ledger/head generation 5, one distinct system-range companion UID per existing person.
- Independent comparison of the normalized bindings/head (excluding only `companion_uid` and generation counters) and every other broker file was identical. Gateway sessions and administration file digests still matched the captured upgrade proof.
- The exact broker token changed because it includes the raw ledger/head bytes, and the owner terminated in verification with `recovery_required`.
- No users, homes, admission, quotas, credentials, selectors, fences or ledger were manually changed. Original operation and root-private evidence are retained on the installation.

## Cause

`internal/host/upgrade_native_linux.go`: `nativeUpgrade.quiesce` captures `InstallationState.Token` in `upgradeProof.BrokerToken`; `nativeUpgrade.preserved` later requires exact token equality. `internal/provision/installation_linux.go` hashes the broker configuration, allowlist, ledger and head bytes into that token. Successor broker startup adds the companions and advances the ledger/head, invalidating that proof even though all pre-existing person and policy state is preserved.

## Reproduction

Use a synthetic two-person v0.1.10 installation without companions. Stage its authenticated v0.1.11 successor, change only `site.release`, preview and run bootstrap, then invoke the returned exact owner with the approved plan, maintenance and interruption approvals. Observe first-start companion allocation followed by verification refusal and closed entry.

## Recovery and required product correction

Same-input recovery must not require erasing journals, weakening isolation or restoring the old ledger. Qualify the expected companion-only migration explicitly while preserving every pre-existing binding and all other state, and persist enough evidence for the same owner to resume safely. Add an installed-predecessor upgrade test that actually begins without companions; fresh-install tests alone do not exercise this transition.

No on-the-spot product repair was made. A decision request about saving the original proof and reconciling only its broker token received no answer; the declared safe default was taken: leave the operation fenced for a product fix. The proof, journal, ledger and fences were not edited. Host check reports 21 passing checks and `operation.fence: recovery_required`; entry remains closed. Both independently observed user-manager Taskfleet units retained their PIDs and start times. No same-owner completion, repeat `no_change`, post-upgrade public acceptance or human sign-in is claimed. The operator has not patched product source or cut a replacement release.

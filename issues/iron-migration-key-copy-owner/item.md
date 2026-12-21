---
created: 2026-12-18
updated: 2026-12-21
type: bug
status: fixed
preparation: ready
priority: normal
provenance: other
provenance_detail: Observed during a named-release upgrade
source_ref: taskfleet:01ma3wwmx1hsqeh8t4qpt6841k/upgrade:iron-state-migration-owner
originating_run: 01ma3wwmx1hsqeh8t4qpt6841k
originating_run_kind: spinoff
lane: iron-own-account
closed: 2026-12-21
---

# Iron state migration rejects the site key copy it creates

## Description

An upgrade from v0.1.20 to v0.1.21 can close the site and stop at `activating` (`unsafe_host_input`, exit 1), after the successor selector is published but before broker and gateway start. `host operation show` reports the running upgrade at `activating`; `host check` cannot be green with the operation fenced. An ordinary retry recreates the input that the owner refuses.

The release declares that the integrations service moves to its own Unix account. In `internal/host/apply_iron_linux.go` at `v0.1.21`, `migrateIronState` calls `copyRecord` as root before `fixTree`. A present site AI or search key record is published in the old iron tree as a root-owned regular file. `fixTree` changes the directory owner and mode, but `fixEntry` correctly refuses an owner other than gateway or iron. The rename to the new state path never occurs. This is a self-created input, not an unexplained change in site or user state.

Add a migration regression with a gateway-owned old iron tree and a synthetic site key record, running the migration with root as a distinct identity. Verify that only files freshly created by the migration acquire the required iron ownership and private group mode before they are published; keep the checks that reject unrelated foreign owners, symlinks, and multiply linked files. Cover retry after interruption between copy and final directory rename, and verify that the source record stays unchanged and service entry reopens only after normal owner acceptance.

Operational recovery verified the generated copy against its original and the existing broker/gateway state against the upgrade proof, preserved root-only copies of the interrupted state, and completed the declared metadata changes and state-directory rename before invoking the same authenticated upgrade owner and approved plan. No key values were logged, and no checks, ledger, or proof were bypassed or changed by the repair.

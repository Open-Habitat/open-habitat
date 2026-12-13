---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed clean release gate failure on a disposable builder
source_ref: taskfleet:01m9qgr3gyxrxbp245bfdw69mn/gate-failure:rootless-overlay-cleanup
originating_run: 01m9qgr3gyxrxbp245bfdw69mn
originating_run_kind: spinoff
closed: 2026-12-13
commits:
- hash: 259c4d518
  summary: Clean the isolated gate store in its rootless namespace
---

# Clean release gate cannot remove its rootless Podman overlay

## Description

On a fresh Ubuntu 24.04 release builder, `scripts/ci-local.sh --clean --json` at `4cf16e5c6` passed 1,014 ordinary browser cases, 388 lab browser cases, Go/contracts, packaging and final checks. It then exited 1 without a passing receipt. The final scratch removal failed with `Permission denied` on the Ubuntu account's home directory inside a rootless Podman overlay layer.

`ci-local.sh` sets HOME and XDG data directories below the gate scratch. Its final `cleanup 0` does a host-side `chmod -R u+w` (discarding failures) and `rm -rf` before writing the passing receipt. The leftover rootless Podman overlay cannot be removed by those commands on the observed VM. The two previous red gates also logged the same scratch removal failure after preserving their browser-test failure evidence; the cleanup defect can therefore be masked by a failed test.

Identify the Podman path that populates that gate-owned store and clean it with the matching ownership/namespace before removing scratch. Prove a green clean gate writes its receipt after successful cleanup on a disposable rootless-Podman builder, and that actual cleanup errors still refuse. The exact subprocess that left the overlay was not established; no receipt should be synthesized from these logs.

## Resolution

### 2026-12-13T14:44:03Z · @issuectl

Fresh Ubuntu 24.04 release gate on 259c4d518: Iron cache miss (92 s), 1014 ordinary and 388 lab browser cases, Go/contracts and packaging passed. Cleanup completed before the receipt was issued. No waiver. Published v0.1.17 release-gate.json SHA-256 662d270e25b8554cba303a9a814b5866c02a6cc753142a635b5cc0bc9a5c00cb.

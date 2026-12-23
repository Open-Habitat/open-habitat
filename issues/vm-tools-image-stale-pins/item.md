---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: worker run
source_ref: taskfleet:01maj8v1tr3088eqj2c09rpaxy/vm-tools-image-stale-pins
originating_run: 01maj8v1tr3088eqj2c09rpaxy
originating_run_kind: spinoff
closed: 2026-12-23
---

# VM tools image cannot be built: pinned Ubuntu package versions are gone

## Description

`test/vm/Containerfile` pins exact Ubuntu package versions that the Ubuntu archive no longer serves, so `localhost/open-habitat-vm-tools:prereq` cannot be built on a host without a cached copy.

Observed: `qemu-system-x86` and `qemu-utils` 1:8.2.2+ds-0ubuntu1.18, `cloud-init` 26.1-0ubuntu1~24.04.1 and `curl` 8.5.0-2ubuntu10.13 all end in "Version ... was not found".

Effect: `scripts/vm-test.sh`, `scripts/test-native-pi-notice.sh` and the default path of `scripts/test-real-pi-controller.sh` stop with "offline prerequisite image unavailable". The Pi 1.10.0 and 1.11.0 updates both needed an improvised image through `OH_PI_CONTROLLER_IMAGE`.

Reproduce: `podman build -f test/vm/Containerfile test/vm`.

## Acceptance Criteria

- [x] A no-cache rootless build succeeds from the pinned base, installs the exact tool versions from a dated archive, and retains the checksum-verified quota modules.

## Resolution

### 2026-12-23T21:19:53Z · @issuectl

Clean rootless image build and networkless image smoke passed using the pinned Ubuntu snapshot. See result.md.

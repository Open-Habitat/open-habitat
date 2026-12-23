## Result

The fixture still uses its digest-pinned Ubuntu base. It now resolves tools,
their dependencies, and the guest's exact quota-module package from the
December 23, 2026 Ubuntu snapshot (`20261223T000000Z`). It retains exact
package versions and the existing module-package SHA-256 check. The signed
Noble release pocket supplies only the pinned bootstrap TLS certificates and
any prerequisites; the dated archive supplies the final certificates.

A rootless `podman build --no-cache --pull=never` succeeded from the pinned
base. A networkless smoke test checked installed versions, created a QCOW2 disk
and a cloud-init seed, imported PyYAML and found both extracted quota drivers.
A second build validated the actual guest YAML with `cloud-init schema` in a
read-only, networkless container. The offline VM script self-test passed
(private-source-only cases skipped).
No guest was booted, no installed tools image was replaced, and this verifies
input reproducibility, not identical output image digests across builds.

## Decisions for later review

Pin a dated archive as well as the package versions. Updating the pins against
the rolling archive would fix today's build but repeat the defect when those
versions were superseded. Do not advance the quota-module ABI independently
of the pinned guest image.

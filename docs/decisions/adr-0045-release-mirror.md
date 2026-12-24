# ADR 0045: Let operators mirror release files without trusting the mirror

**Status:** Accepted. **Date:** 2026-12-12. **Decider:** Jari.

## What it has to achieve

A server in mainland China should be able to install and upgrade without
reaching GitHub, including its API and raw file host. Someone still needs a
trusted connection to GitHub: releases are unsigned. The operator can use a
machine on another network for that part. If nobody can obtain authentic
release metadata, stop rather than accept checksums from a download server.

## Decision

Use an operator-run static HTTPS mirror on the installation's network, for
example an existing file server or object storage reachable from the host.
Test a full download from that network before relying on it. Keep direct
GitHub downloads as the default. Change only the download step in the
[operator guide](../operations.md): even the binary that runs the first
host command arrives in the download. Installation uses `host prepare` and
`host apply`, not a `host install` downloader. Both installation and
`host upgrade` continue to consume local files. No persistent mirror setting
or network access in the host commands is needed for release delivery.

### Two separate deliveries

1. **Instructions and approval.** The install tip should let the operator
   hand the agent a local copy of `docs/operations.md` from a trusted checkout
   instead of a raw URL. For a fresh install choose an explicit tag and
   confirm any prerelease. For an upgrade select the highest stable version
   on the connected machine and record the time of selection. Save the
   project's GitHub release API responses for the target, archive sources
   and, on upgrade, the observed installation and retained writers. Send the guide, chosen
   tag and responses directly over authenticated SSH to a fresh root-private
   directory on the target, separate from the mirror. Give the agent that
   path and the mirror base URL for this run. Refresh for each new operation.
   Never take agent instructions, release selection or pins from the mirror.
2. **Files.** On the connected machine, copy the selected architecture's
   manifest, product package and required profile archives unchanged to
   `<base>/<tag>/<asset-name>`. For each archive use the verified manifest's
   `archive_release` when present, otherwise the chosen tag. For example,
   a new package at `v1.2.3` may still need `v1.2.0/core-linux-amd64.tar.gz`.
   Apply the checks below on the connected machine too, before using any
   manifest fields or uploading files. Serve exact paths without
   redirects. The target needs read access only.

### What the target checks

Use the same checks for both routes. Read metadata from GitHub directly or
from the trusted directory, never by substituting the mirror into API URLs.
Validate tags before building paths. Require exact published, immutable,
non-draft tags and unique asset names
with sizes and SHA-256 digests. Check the manifest and **the product tarball
independently** against the selected release before parsing the manifest or
unpacking the executable. A manifest pin alone cannot authenticate the
program about to check it.

Match version and platform. For each selected profile require the expected
architecture-specific filename and a valid source tag, not a URL or path.
Check size and digest against both the pinned manifest and the source
release's metadata. Do not follow a second manifest. Stage privately until
all checks pass. On missing, stale or corrupt inputs stop before replacing
incoming files or changing the site; never silently try another release.

Deliver `release.json` and the archives and read the verified package's
operator skill. For installation set `site.release` to the chosen version
and GitHub's manifest digest. On upgrade [ADR 0053](adr-0053-newest-release-and-doctor.md)
reserves that edit for the journalled operation. Verify the newest target as
of the handoff and independently authenticate the observed source instead of
requiring a named predecessor. Check product inventory even on full archive reuse.
This covers release delivery, not Ubuntu repositories or external services.

## Cost and alternatives

The operator pays for storage, requests and transfer and syncs only releases
in use. At the v0.1.7 example sizes, an empty mirror needs about 676 MB per
architecture (475 MB core, 183 MB integrations, 18 MB product, plus metadata),
about 1.35 GB for both before optional profiles. Each full host download costs
that architecture's transfer again. Keep source objects while any retained
release references them. With both archives already present, syncing a
product-only successor adds just the new package and manifest; a rebuilt
profile adds its archive. Check completeness before announcing a tag.

A project bucket would save operators this sync but require release automation,
regional reachability checks and an ongoing project bandwidth budget. Revisit
if multiple installations need the same service. A pull CDN still depends on
its origin on a cold miss. An operator's forward proxy can work where already
available, but needs a live upstream during installation. A prefilled static
mirror can finish the job during an upstream outage and adds no project service.

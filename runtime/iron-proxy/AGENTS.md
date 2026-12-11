# Carried iron-proxy input

Open Habitat ships the unpatched upstream iron-proxy release named in
`pin.sh` (ADR 0044). It reaches an installation only inside the verified
product release, as `iron-proxy` beside `open-habitat`, with its licence,
notice and linked-module licences (`THIRD-PARTY-NOTICES`). Never download,
compile or patch iron at service startup, and never carry a local patch: a
behaviour the product needs from iron is configuration, or an upstream change.

`artifacts.sha256` pins the exact binary each target may ship, and both the
packager and `scripts/verify-release.sh` refuse any other bytes, so a cached or
substituted build cannot reach a release. That requires the build to be
reproducible: the builder takes Go from the pinned archive and builds with
`-trimpath` and an empty build ID, so a rebuild on any host gives the same bytes.
When re-pinning, verify the upstream tag, commit, source digest, pristine module
locks and licence; rebuild, record both binaries' digests in `artifacts.sha256`,
regenerate the notice with
`scripts/go-binary-notices.py generate --out THIRD-PARTY-NOTICES --main-version TAG`
from both binaries (the build records its main module as `(devel)`), then run
`scripts/test-iron-runtime.sh` on the build.

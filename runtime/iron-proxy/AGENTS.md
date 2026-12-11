# Carried iron-proxy input

Iron reaches an installation only inside the verified product release, as
`iron-proxy` beside `open-habitat`: the secrets companion runs exactly
`/opt/open-habitat/current/iron-proxy` and refuses one that is not root's
alone, so a hand-installed or qualification build is never a substitute.
It ships with its licence, notice and linked-module licences
(`THIRD-PARTY-NOTICES`). Never download, compile or patch iron at service
startup.

`artifacts.sha256` pins the exact binary each target may ship, and both the
packager and `scripts/verify-release.sh` refuse any other bytes, so a cached or
substituted build cannot reach a release. That requires the build to be
reproducible: the builder takes Go from the pinned archive and builds with
`-trimpath` and an empty build ID, so a rebuild on any host gives the same bytes.
When re-pinning, verify the upstream tag, commit, source digest, pristine module
locks, licence and ordered patches; rebuild, record both binaries' digests in
`artifacts.sha256`, regenerate the notice with
`scripts/go-binary-notices.py generate --out THIRD-PARTY-NOTICES --main-version TAG`
from both binaries (the build records its main module as `(devel)`), then repeat
the native UID proof and the companion's static-key lab in `TESTING.md`.

The protected use socket is the Unix **tunnel** listener, not the HTTP,
HTTPS or metrics listener. Keep every other socket in holder-private state;
disable unneeded services. Use an explicit UID allowlist and an owner-controlled,
client-nonwritable parent directory. Iron does not remove a pre-existing inode
at bind time; recovery belongs to the supervisor after it has fenced and reaped
its prior generation. Do not repair a bind failure by deleting an unknown path.

For a static key, configure a fixed DNS name and explicit nonzero `port` in both
CONNECT and inner-request allow rules, and in the TLS-only, required substitution
rule. Use a single configured header, normal upstream trust and a reviewed
method/path without reflection or credential minting. Do not configure origin
rewrites or alternate outbound proxies. Do not use built-in OAuth for a person's
credentials: the token-source correction does not persist rotated grants.

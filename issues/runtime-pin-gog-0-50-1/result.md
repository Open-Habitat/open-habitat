# gog 0.50.1

The integrations profile carries gog 0.50.1 for both Linux targets. All four archive and executable digests come from the downloaded files; the archive digests match upstream's checksum list. The notices were generated from both executables and list the same modules at newer versions.

## Evidence

- Habitat's own Google adapter ran against the real 0.49.0 and 0.50.1 executables in a throwaway test: it stored a grant with one version, then read the scopes and exported the refresh token with the other, in both directions, and removed the account. Upgrade and rollback both keep the login.
- The JSON of `auth credentials set`, `auth tokens import`, `auth list` and `auth tokens export` has the same fields in both versions.
- The three service probes (`gmail labels list`, `calendar calendars --max 1`, `contacts list --max 1`) are still accepted and get as far as Google's token address without network. Their real answers were not checked; Habitat reads only their exit status.
- An empty `--account` is now refused with exit 2. Habitat always passes the address.
- `scripts/test-integrations-runtime.py` passes on the built linux-amd64 profile, and `scripts/test-profile-runtime-build.py` passes.

## Limits

No live Google account was used. The arm64 archive was downloaded and its digest and notices checked, but it was not run; arm64 is built at release.

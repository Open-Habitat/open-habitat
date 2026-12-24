Verdict: safe-to-bump

Both fixes concern the upstream HTTP server. Habitat starts a local stdio server
and manages the Microsoft grant separately. The shipped tool definitions and
native cache API are unchanged, and the existing scope patch produced identical
output against both published packages.

## What changed and where it matters

- [0.207.5](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.207.5)
  extends the OAuth proxy's retry without a client secret to AADSTS90023 **only**
  when the description identifies a public client sending a secret. The previous
  700025 case remains. This is not a change to native MSAL refresh.
- [0.207.6](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.207.6)
  can return HTTP 401 with an `invalid_token` challenge instead of a tool error
  when Graph returns 401 `InvalidAuthenticationToken` for the caller's bearer
  token. It excludes batches and on-behalf-of flows, and does not challenge if
  Graph also accepted that token during the request. The [two-commit diff](https://github.com/Softeria/ms-365-mcp-server/compare/v0.207.4...v0.207.6)
  gates the Graph client bookkeeping on matching request context. No breaking
  change for stdio, tool schemas, scopes or CLI arguments.

`internal/host/integrations_linux.go` selects the packaged wrapper.
`internal/daemon/integrations/microsoft_linux.go` (`microsoftMCPCommand`,
`microsoftMCPArgs`, `microsoftMCPEnabledTools`) selects organisation mode,
explicit tools and grant scopes, not HTTP. This serves Outlook mail including
shared reads, calendar, contacts, Teams and OneDrive/SharePoint tools.
`runtime/profiles/integrations/microsoft-native.mjs` imports `dist/auth.js` and
`dist/token-cache-storage.js` for grant import, reload and verification. Both
files are byte-identical; the separate rclone file connection needs no change.

**Capabilities:** no new tools or permissions. A future remote HTTP integration
could use the challenge to prompt reauthentication, but would need an approved
bearer-token trust boundary and client handling for challenges without replaying
writes. Neither hosting that endpoint nor changing consent belongs in this bump.

## Installability and supply chain

At 12:17 UTC on 2026-12-24 the [npm registry](https://registry.npmjs.org/@softeria%2fms-365-mcp-server)
listed 0.207.6 as `latest`, not deprecated, published at 09:21:50 UTC (about
three hours old, 19 minutes after 0.207.5). Short soak time; recheck the tag
before landing. Maintainer list, publisher identity, repository, bin, scripts,
regular and optional dependency specifications match 0.207.4. No install hooks.
Node >=20 is satisfied by 22.24.0 on both targets in
`runtime/profiles/integrations/artifact-lock.json`.

For both [old](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.207.4.tgz)
and [new](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.207.6.tgz)
tarballs I checked SHA-512 against registry integrity and verified both registry
signatures per version with the same [npm signing key](https://registry.npmjs.org/-/npm/v1/keys)
(two signatures, not independent signers). The [candidate attestations](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.207.6)
name the downloaded SHA-512; SLSA v1 identifies upstream's `release.yml` on
`main` at `6208863dab6a93e9701470218f39a051572a18c3`, matching `gitHead` and
the release. Checked statement contents, not the Sigstore trust chain.

Each tarball contains the same 111 paths. Only `package.json`, `dist/server.js`,
`dist/graph-client.js` and `dist/lib/microsoft-auth.js` differ. MIT and LICENSE
unchanged; no bundled dependency tree, new licence obligations or native addon.
The existing optional MIT `keytar` install script stays disabled by
`scripts/build-profile-runtime.sh` (`npm ci --ignore-scripts`). Keep the existing
transitive lock. Both linux-amd64 and linux-arm64 fetch the same npm bytes:
470,877 → 471,201 compressed and 2,678,978 → 2,680,345 unpacked. No new
per-target downloads. These are package sizes, not sealed archive measurements.

## Mechanical bump and evidence to require

1. In `runtime/profiles/integrations/` raise `package.json` and regenerate
   `package-lock.json` with `npm install --package-lock-only --ignore-scripts`.
   Expect only the root spec and server version, URL and integrity to change.
   Raise `ms-365-mcp-server-scopes.json`'s version and the explicit assertion in
   `scripts/test-integrations-runtime.py`. I ran `patch_ms365_scopes` from
   `scripts/integrations-runtime-build.py` in memory against both published
   `dist/endpoints.json` files with only the matching version substituted. All
   16 tool checks passed; patched SHA-256 for both was
   `abeca08c5a6d55230513c2e3fefc4bfe71bd5ad6fb08799a5a0a608de484403d`.
2. No `artifact-lock.json` SHA-256, Go notices, Rust crate/licence records,
   browser or core lock, bridge patch or host version constant changes.
   `internal/host/release_closure_linux.go` checks npm components against the
   applicable lock. The integrations builder inventories licences and reseals
   files, components and archive digests. Rebuild integrations natively for
   each target and regenerate the matching release manifest with core per
   `docs/operations.md`, “Build and verify runtime archives”.
3. Follow `TESTING.md`: run `python3 scripts/test-profile-runtime-build.py`,
   `go test ./internal/host -run TestIntegrationsClosure`, then
   `scripts/build-profile-runtime.sh integrations NEW_OUTPUT` on each target
   and `python3 scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME`
   for closure, notices, wrappers and account listing. In a disposable copy
   run `bin/node microsoft-native.test.mjs` with the documented synthetic
   fixtures. Set `OH_TEST_MICROSOFT_RUNTIME` to that runtime and `OH_TEST_RCLONE`
   to its pinned binary; run `go test -v -count=1 ./internal/daemon/integrations
   -run 'TestMicrosoft(MCPToolsPinnedServer|SingleGrantNativeRuntime)'` and
   check neither skips. These exercise actual tool filtering and native grant
   reload/rotation, not live consent. Archive builds and these acceptance tests
   are for the bump, not claimed by this package comparison.

Verdict: safe-to-bump

0.207.5 fixes the server's HTTP OAuth endpoint. Open Habitat starts the
server over stdio and handles Microsoft sign-in separately. No product
contract or permission change is needed.

## What changed and who sees it

The [release notes](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.207.5)
and [tag diff](https://github.com/Softeria/ms-365-mcp-server/compare/v0.207.4...v0.207.5)
show one fix and its tests. For code exchange and refresh, the upstream
[HTTP token handler](https://github.com/Softeria/ms-365-mcp-server/blob/v0.207.5/src/server.ts)
already retried once without the client secret on AADSTS700025. It now also
retries on AADSTS90023 **only** when the description identifies a public
client sending a secret. Other invalid requests still fail. Of 111 files in
each published package, only `dist/lib/microsoft-auth.js` and the version in
`package.json` differ. No breaking changes, new tools or schema changes.

- `internal/daemon/integrations/microsoft_linux.go` (`microsoftMCPCommand`,
  `microsoftMCPArgs`), `microsoft_server_linux.go` and `internal/msmcp/`
  serve Microsoft mail, calendar, contacts, files and Teams through the
  native process. They do not enable the HTTP `/token` route.
- `runtime/profiles/integrations/microsoft-native.mjs` uses the unchanged
  `dist/auth.js` and `dist/token-cache-storage.js` for the single-grant
  integration. The patch does not change native refresh or protected
  Microsoft access (`microsoft-protected.mjs`).

**New capabilities:** none to expose. Only a separate HTTP OAuth deployment
would benefit from this interoperability fix. That would require a decision
about listener access, client registration and token handling, not a flag
change in this bump. No such work is recommended.

## Installability and supply chain

At 09:17 UTC on 2026-12-24 the [npm registry](https://registry.npmjs.org/@softeria%2fms-365-mcp-server)
listed 0.207.5 as `latest`, not deprecated, published at 09:02:52 UTC
(about 14 minutes old). Recheck before landing given its age. Publisher,
maintainers, repository, bin, scripts and all dependency declarations match
0.207.4. No install hooks or bundled dependencies; MIT and LICENSE bytes
are unchanged. Keeping the transitive lock intact preserves dependency
licences. Node >=20 is satisfied by 22.24.0 in both core and integrations
`artifact-lock.json` files.

Both downloaded tarballs matched npm SHA-512 integrity. Both registry
signatures on each version verified against the [npm keys](https://registry.npmjs.org/-/npm/v1/keys)
using the same key ID. The [old](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.207.4)
and [new](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.207.5)
attestations name the downloaded digests. SLSA v1 identifies the same
repository's `.github/workflows/release.yml` on main and the corresponding
`gitHead` (`e625147` → `cbd4c59`). This checks statement contents, not the
Sigstore certificate chain.

For **linux-amd64 and linux-arm64**, the same npm tarball grows from
470,877 to 470,954 bytes (+77), unpacked from 2,678,978 to 2,679,238
(+260). These are not measured final archive sizes. No new native module
or target download. Optional `keytar` stays at 7.9.0; `npm ci --ignore-scripts`
in `scripts/build-profile-runtime.sh` skips its native installer. Each target
still uses its own locked Node download and matching build host.

## Mechanical bump and proof

1. In `runtime/profiles/integrations/` raise `package.json` and regenerate
   `package-lock.json` with `npm install --package-lock-only --ignore-scripts`.
   Expect only the root pin and server version, URL and integrity to change.
   Raise the version guard in `ms-365-mcp-server-scopes.json` and the assertion
   in `scripts/test-integrations-runtime.py`. I ran `patch_ms365_scopes` from
   `scripts/integrations-runtime-build.py` against the candidate's published
   `dist/endpoints.json` with only the guard raised in memory. All 16 rewrites
   matched uniquely. Keep the patch; no core bridge patch change.
2. No artifact-lock SHA-256, native NOTICE, Go third-party notices, Rust
   crate/licence records, browser or core lock changes. No Go version constant
   to raise: `internal/host/release_closure_linux.go` verifies the shipped npm
   lock. Rebuild integrations to regenerate component licence inventories,
   file hashes, archive digest and release manifest for each target.
3. Run `python3 scripts/test-profile-runtime-build.py` and `go test ./internal/host -run 'TestIntegrationsClosure|TestReleaseClosureNPMLock|TestReleaseNPMLockCPU'`.
   Follow the [archive procedure](../../docs/operations.md#build-and-verify-runtime-archives-development-releases)
   on each target: `scripts/build-profile-runtime.sh integrations OUTPUT`,
   `python3 scripts/test-integrations-runtime.py OUTPUT CORE_RUNTIME`, then
   `runtime-release manifest` with matching core and platform.
4. Follow [Microsoft qualification](../../TESTING.md#integration-tools-and-microsoft-native-single-grant-qualification)
   in a disposable payload. Run `bin/node microsoft-native.test.mjs` with its
   fixtures and set `OH_TEST_MICROSOFT_RUNTIME` and `OH_TEST_RCLONE` for
   `go test -count=1 -v ./internal/daemon/integrations -run 'TestMicrosoftMCPToolsPinnedServer|TestMicrosoftSingleGrantNativeRuntime'`.
   Check neither test skipped. These verify tool exposure, scopes, import and
   refresh, not live consent. Archive and runtime tests remain for the bump.

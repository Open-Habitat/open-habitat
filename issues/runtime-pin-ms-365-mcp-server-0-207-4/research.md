Verdict: safe-to-bump

The Outlook delta tool schemas change, but Habitat discovers them from the
server and does not construct calls with the removed arguments. No grant,
registration or adapter change is needed. The existing scope patch applies
with just its version raised. Recheck npm `latest` before landing: this was
the second release in two hours.

## Installability and supply chain

At 11:02 UTC on 2026-12-23 the [npm registry](https://registry.npmjs.org/@softeria%2fms-365-mcp-server)
listed 0.207.4 as latest, published at 10:13 UTC (49 minutes old), not deprecated.
Across 0.207.1–4 the publisher, maintainer list, repository, CLI entry, scripts,
MIT licence and dependency declarations are unchanged. Node >=20 fits the
22.24.0 in both `runtime/{core,profiles/integrations}/artifact-lock.json` files.
No install hooks in the server, bundled node_modules, new native code or
licence changes: the two endpoint releases ship identical LICENSE bytes.
The [source comparison](https://github.com/Softeria/ms-365-mcp-server/compare/v0.207.1...v0.207.4)
updates hono, parse5 and semver in upstream's development tree lock only;
those updates do not ship through this bump. Preserve the integrations lock's
4.13.23, 8.0.1 and 7.8.5 respectively and the rest of its transitive tree.

For all four releases I checked tarball SHA-512 against npm integrity and
verified the registry signatures over name, version and integrity with the
[npm public keys](https://registry.npmjs.org/-/npm/v1/keys). Both statements in
each npm attestation bundle name the downloaded digest. The SLSA v1 records
identify the same repository's `.github/workflows/release.yml` on main and
match each `gitHead` ([candidate attestations](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.207.4),
commit `e6251470ad9774359db8f1a7fb582306873d398c`). This checks provenance
contents, not an independent Sigstore chain verification.

Both linux-amd64 and linux-arm64 use the same npm bytes: 468,675 → 470,877
compressed bytes, 2,668,033 → 2,678,978 unpacked. These are package sizes,
not measured archive deltas. No new target downloads. The existing optional
native `keytar` 7.9.0 remains inventoried; `scripts/build-profile-runtime.sh`
runs `npm ci --ignore-scripts`, so its native installer does not run. Each
target still uses its own locked Node archive on a matching build host.

## Product impact and compatibility

- [0.207.2](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.207.2)
  compacts JSON text results, not their data. This reaches the Microsoft
  mail, calendar, contacts, files and Teams tools. `internal/msmcp/{mux,client}_linux.go`
  relay tool definitions and results; they do not depend on indentation.
- [0.207.3](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.207.3)
  and [the implementation](https://github.com/Softeria/ms-365-mcp-server/pull/917)
  let `list-mail-folder-messages-delta`, `list-calendar-events-delta` and
  `list-calendar-view-delta` resume from a deltaLink via `token`. Calendar
  view needs dates on first sync, not resume. Mail delta drops ignored
  `search`, `skip` and `count`; `top` controls page size rather than truncating
  sync. Hard-coded callers should rediscover schemas. Habitat lists these
  names in `internal/daemon/integrations/microsoft_linux.go` and
  `internal/msmcp/areas.go`, not fixed argument schemas. The separate drive
  sync in `microsoft_pin_native_linux.go` does not use these tools.
- [0.207.4](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.207.4)
  sends a User-Agent when fetching OAuth client metadata and honors a plural
  supported-methods list containing `none`. That is the HTTP authorization
  server path, not Habitat's stdio `microsoftMCPCommand` or native single-grant
  login. The published `dist/auth.js` and `dist/token-cache-storage.js` imported
  by `runtime/profiles/integrations/microsoft-native.mjs` are byte-identical.

## Bump and proof

1. In `runtime/profiles/integrations/` raise `package.json` and regenerate
   `package-lock.json` with `npm install --package-lock-only --ignore-scripts`.
   Expect only the root pin and server version, resolved URL and SHA-512.
   Raise `ms-365-mcp-server-scopes.json`'s version and the explicit assertion
   in `scripts/test-integrations-runtime.py`. I ran `patch_ms365_scopes` from
   `scripts/integrations-runtime-build.py` against the published candidate's
   `dist/endpoints.json` with the version changed in memory: all 16 unique
   metadata matches passed. Keep the rewrites intact.
2. No artifact-lock SHA-256, native NOTICE, Go notices, Rust crate/licence
   records, core or browser lock, bridge patch or Go version constant changes.
   `internal/host/release_closure_linux.go` checks npm against the shipped
   lock. Rebuild integrations for both targets to regenerate component licence
   lists, file hashes, archive digests and manifest, not hand-edit them.
3. Run `python3 scripts/test-profile-runtime-build.py` and `go test ./internal/host
   -run 'TestIntegrationsClosure|TestReleaseClosureNPMLock|TestReleaseNPMLockCPU'`.
   Follow [archive instructions](../../docs/operations.md#build-and-verify-runtime-archives-development-releases)
   per target: `scripts/build-profile-runtime.sh integrations` with fresh output,
   `python3 scripts/test-integrations-runtime.py OUTPUT CORE_RUNTIME`, then
   `runtime-release manifest` with matching core and platform.
4. Follow [Microsoft qualification](../../TESTING.md#integration-tools-and-microsoft-native-single-grant-qualification)
   in a disposable payload: run `microsoft-native.test.mjs` with its fixtures,
   set `OH_TEST_MICROSOFT_RUNTIME` and `OH_TEST_RCLONE` and run `go test -count=1
   ./internal/daemon/integrations -run 'TestMicrosoftMCPToolsPinnedServer|TestMicrosoftSingleGrantNativeRuntime'`.
   These check actual tool exposure, scopes, cache and refresh, not live consent.
   Also inspect `tools/list` for the three delta schemas and exercise a synthetic
   nextLink then deltaLink round trip. Archive and provider checks were not run
   in this research pass.

## Separate opportunities

Agents can already use the refreshed Outlook schemas after the bump. For a
reusable “changes since last check” workflow, teach agents to finish paging
before saving a cursor, scope it to the grant and query, and restart on 410;
no background sync is needed. [To Do list delta](https://github.com/Softeria/ms-365-mcp-server/blob/v0.207.4/src/endpoints.json)
also gains correct resume, but is outside the allowlist. Adding it requires a
consent decision (`Tasks.ReadWrite` upstream even for this read), area mapping,
registration and grant-boundary tests. Neither proposal belongs in the bump.

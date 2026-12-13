Verdict: safe-to-bump

The existing Microsoft registration works without enabling structured output.
The candidate passed the scope patch, per-grant tool inventory and native cache
tests in a disposable install. No new Graph permission or product change is needed.

## Installability and trust

- [0.205.0](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.205.0)
  adds experimental structured results, off by default. [0.205.1](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.205.1)
  changes guidance for totals and grouping, not the default number of pages.
  The [full diff](https://github.com/Softeria/ms-365-mcp-server/compare/v0.204.1...v0.205.1)
  also tightens boolean controls such as `confirm` and `fetchAllPages` (use
  booleans, not strings), and strips property-qualified OData metadata while
  retaining nextLink, deltaLink and count. Habitat does not rely on the removed
  annotations or generate string controls. No breaking change for its callers.
  Comparing published `dist/endpoints.json` gives 374 entries in both; only
  `llmTip` and `descriptionOverride` differ. Auth and token-cache JS are identical.
- [npm metadata](https://registry.npmjs.org/@softeria%2fms-365-mcp-server):
  latest, not deprecated, published 2026-12-13 21:01 UTC, only about 16 minutes
  old at inspection. Same repository, maintainers, publisher, CLI entry point,
  Node >=20 (integrations pins 22.23.5), no install lifecycle scripts. MIT
  LICENSE unchanged; no bundled node_modules. A scratch lock regeneration
  changed no dependency or licence beyond the server's own version and digest
  records. No new native or external runtime requirement.
- Verified both tarballs against registry SHA-512 and both registry signatures
  per version over `name@version:integrity` with the same [npm signing key](https://registry.npmjs.org/-/npm/v1/keys).
  Both advertise SLSA v1. The [candidate attestations](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.205.1)
  name the downloaded digest; provenance identifies `.github/workflows/release.yml`
  on upstream main at `ff3d2548a62c7650948453812c547656ddb5a5c7`, matching npm
  gitHead. Checked payload binding, not independent Sigstore chain verification.
- For both linux-amd64 and linux-arm64, the same [old](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.204.1.tgz)
  and [new](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.205.1.tgz)
  npm archives measure 451,079 → 463,291 bytes compressed and 2,414,269 →
  2,637,136 unpacked (+222,867 bytes before sealing). No new target downloads
  or native modules. Optional keytar stays inventoried; `scripts/build-profile-runtime.sh`
  runs `npm ci --ignore-scripts`, so its native installer does not run. These
  are package measurements, not final integrations archive sizes.

## Bump and proof

In `runtime/profiles/integrations/`, raise `package.json` exactly and regenerate
`package-lock.json` with `npm install --save-exact --package-lock-only --ignore-scripts @softeria/ms-365-mcp-server@0.205.1`.
Expect just the root pin and server version, URL and integrity. Raise the version
in `ms-365-mcp-server-scopes.json` and the assertion in `scripts/test-integrations-runtime.py`.
`scripts/integrations-runtime-build.py:patch_ms365_scopes` accepted all 16
existing transformations unchanged against the candidate `dist/endpoints.json`.
No other source patch. `internal/host/release_closure_linux.go` derives npm
component versions from the lock; no separate server constant. No artifact-lock
SHA-256, Go notices, adapter NOTICE, Rust crate/licence records, browser lock or
core pin changes. Rebuild integrations to regenerate file hashes, npm licence
inventory, artifact metadata and the release manifest.

- Ran scratch npm ci with scripts disabled (190 packages), applied the builder
  patch and used the wrapper's explicit Node invocation. `microsoft-native.test.mjs`
  and `OH_TEST_MICROSOFT_RUNTIME=<runtime> go test -count=1 ./internal/daemon/integrations -run TestMicrosoftMCPToolsPinnedServer`
  passed on Node 22.23.2. This was not a sealed build or live consent test.
- At bump time follow [TESTING.md](../../TESTING.md#integration-tools-and-microsoft-native-single-grant-qualification):
  run `python3 scripts/test-profile-runtime-build.py` and `go test ./internal/host -run 'TestMergeIntegrationTools|TestIntegrationsClosure'`.
  On each matching native target build with `scripts/build-profile-runtime.sh integrations`,
  run `scripts/test-integrations-runtime.py` against the matching core, repeat
  the two checks above on the disposable built runtime and run
  `TestMicrosoftSingleGrantNativeRuntime` with pinned rclone. Verify each
  core/integrations pair with `runtime-release manifest` per the
  [archive guide](../../docs/operations.md#build-and-verify-runtime-archives-development-releases).

## Product reach and separate proposal

`runtime/profiles/integrations/microsoft-native.mjs` imports the server's auth
and cache modules for single-grant import, verification and refresh alongside
rclone. `internal/daemon/integrations/microsoft_linux.go` selects tools and
scopes; `microsoft_server_linux.go` binds the shared process. `internal/msmcp/areas.go`,
`mux_linux.go` and `client_linux.go` expose filtered tools to Pi across mail,
calendar, contacts, files, admin and Teams. The new paging hints can help agents
avoid counting only the first page. Scope filtering narrows discovery, not the
authority of the grant; keep the existing guarded-call checks.

Separately, if a client needs typed results, trial `--structured-output` in
`microsoftMCPArgs`. Upstream's [schema implementation](https://github.com/Softeria/ms-365-mcp-server/blob/ff3d2548a62c7650948453812c547656ddb5a5c7/src/lib/output-schema.ts)
adds `outputSchema` and parallel `structuredContent` for eligible read-only
JSON operations, not writes or binary downloads. Test schema forwarding and Pi
consumption through the area relay, fallback to text, and payload size for
multi-page results before enabling it. Leave it off in this bump.

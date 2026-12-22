Verdict: safe-to-bump

The only observable change is less whitespace in JSON text returned to agents. No Microsoft tool, permission, grant format or parsed result changes. The bump needs four mechanical file updates, including the scope patch's version guard and a test expectation. This assessment is against `8426916bd`; no runtime inputs were changed.

## What ships

The [release notes](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.207.2) and [one-commit comparison](https://github.com/Softeria/ms-365-mcp-server/compare/v0.207.1...v0.207.2) agree with a recursive comparison of the published [0.207.1](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.207.1.tgz) and [0.207.2](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.207.2.tgz) tarballs. Only three files differ:

- `dist/graph-client.js` stops requesting indentation for ordinary and metadata-bearing Graph responses. `_meta`, raw output, TOON and the option to request pretty printing remain intact.
- `dist/graph-tools.js` also compacts `get-tool-schema` for both Graph and utility tools. Upstream added regression tests for both output paths.
- `package.json` changes only the version. Node `>=20` admits the integrations profile's own Node `22.24.0` (`runtime/profiles/integrations/artifact-lock.json`). MIT and the licence file are unchanged. Neither package bundles a dependency tree; no change to embedded code licences, dependency ranges, optional packages, entry points or install hooks. The server has no install script.

### Publication checks

The [npm registry record](https://registry.npmjs.org/@softeria%2fms-365-mcp-server) showed `latest` 0.207.2, not deprecated, published 2026-12-21 21:31:42 UTC (about 2½ hours old at inspection). Little field history, but the repository, publisher and maintainer list match 0.207.1. Both tarballs matched their SHA-512 integrity values. Both registry signatures on each version verified against the [npm public keys](https://registry.npmjs.org/-/npm/v1/keys) over `name@version:integrity`.

The [old](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.207.1) and [new](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.207.2) publish and SLSA v1 statements name the corresponding tarball digests. Both provenance commits match npm `gitHead`; the candidate names the upstream `.github/workflows/release.yml` on `main` and release commit `119cd2baca7fee52652e0bfeaf5e20c184ab67fb`. These are decoded statement checks, not independent Sigstore chain verification.

### Both Linux targets

The same JS tarball goes into `linux-amd64` and `linux-arm64`: 468,675 → 468,661 bytes downloaded, 2,668,033 → 2,667,983 unpacked. No new native module or per-target download. The existing optional `keytar` 7.9.0 remains in the integrations npm lock; `scripts/build-profile-runtime.sh` uses `npm ci --ignore-scripts`, so its native installer does not run. Existing target-specific Node and tool downloads stay pinned. These sizes are for npm, not the sealed archives; rebuild integrations natively for each target to measure those.

## Bump and proof

1. In `runtime/profiles/integrations/`, set the exact pin in `package.json` and regenerate `package-lock.json` with `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`. Expect only the root dependency and server version, URL and integrity to change. Reject unrelated dependency or licence churn.
2. Advance `ms-365-mcp-server-scopes.json`'s version only. I ran `patch_ms365_scopes` from `scripts/integrations-runtime-build.py` in memory against both published `dist/endpoints.json` files with matching version guards. All 16 rules applied and the patched bytes were identical. Update the exact version assertion in `scripts/test-integrations-runtime.py`. No other source patch changes.
3. No `artifact-lock.json` SHA-256, native notices, Rust crate/licence records, core or browser lock changes. `internal/host/integrations_linux.go` pins native tools, not this npm version; `internal/host/release_closure_linux.go` checks npm components against the lock. No Go version constant to raise. The builder regenerates licence references, inventory and digests; use fresh integrations archives and release manifests, not old archive hashes.

For the bump, follow [Testing](../../TESTING.md#integration-tools-and-microsoft-native-single-grant-qualification) and [archive verification](../../docs/operations.md#build-and-verify-runtime-archives-development-releases):

- Run `python3 scripts/test-profile-runtime-build.py` and `go test ./internal/host -run 'TestMergeIntegrationTools|TestIntegrationsClosure'`. On each native builder run `scripts/build-profile-runtime.sh integrations` with a fresh output directory, `scripts/test-integrations-runtime.py` with that directory and the matching core runtime, then `runtime-release manifest` with both artifacts for the target. These check patch guards, sealed files, wrappers, npm inventory and release closure.
- In a disposable payload run `microsoft-native.test.mjs` with the documented synthetic fixtures. Set `OH_TEST_MICROSOFT_RUNTIME` and `OH_TEST_RCLONE` as documented and run `go test -count=1 -v ./internal/daemon/integrations -run 'TestMicrosoft(SingleGrantNativeRuntime|MCPToolsPinnedServer)'`. Check that neither skips: they exercise native grant reload and the actual tool/scope surface. For the changed formatting, parse a synthetic Graph result and compare values rather than snapshotting spaces. These are proposed bump checks, not completed builds or live consent evidence.

## Product effect and opportunities

`internal/daemon/integrations/microsoft_server_linux.go` registers Microsoft area relays. `internal/msmcp/areas.go`, `mux_linux.go` and `shared_mail.go` govern which Outlook, files, Teams and other Graph calls reach the server. Their responses now take less space in Pi context. `internal/daemon/microsoft-permission.mjs` parses lookup results with `JSON.parse`, not line layout. The native adapter `runtime/profiles/integrations/microsoft-native.mjs` imports unchanged auth and token-cache modules. The upstream schema helper is not in the area allowlists.

No new capability to expose. The compact output benefit arrives automatically; no new schema tool, UI, scope or product setting is needed. The [upstream change](https://github.com/Softeria/ms-365-mcp-server/commit/119cd2baca7fee52652e0bfeaf5e20c184ab67fb) reports tokenizer-specific savings, not a measured Habitat cost reduction.

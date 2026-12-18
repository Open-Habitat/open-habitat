Verdict: safe-to-bump

The Microsoft integration can take 7.2.5 without changing its grant, tenant
or cache contract. The candidate passed the native adapter suite with the
profile's Node. Update the package test's exact version assertion as well as
the pin and lock; otherwise it will reject the new archive.

## What changed

At 10:17 UTC on 18 December 2026, npm marked 7.2.5 `latest`, published at
08:30 UTC (under two hours old), not deprecated. The upstream [Node log](https://github.com/AzureAD/microsoft-authentication-library-for-js/blob/dev/lib/msal-node/CHANGELOG.md),
[Common log](https://github.com/AzureAD/microsoft-authentication-library-for-js/blob/dev/lib/msal-common/CHANGELOG.md)
and [releases](https://github.com/AzureAD/microsoft-authentication-library-for-js/releases)
still stopped at 7.2.4 and 16.18.0 for these packages. The comparison below
uses the shipped sources, not an inference from patch numbering.

* [Node 7.2.4](https://registry.npmjs.org/@azure/msal-node/-/msal-node-7.2.4.tgz) → [7.2.5](https://registry.npmjs.org/@azure/msal-node/-/msal-node-7.2.5.tgz): apart from version metadata, only `src/client/ClientCredentialClient.ts` and `OnBehalfOfClient.ts` changed. They delegate access-token cache dimensions to Common. An internal cache lookup loses its last optional argument; neither the public-client API nor the Node cache serializer changed.
* [Common 16.18.0](https://registry.npmjs.org/@azure/msal-common/-/msal-common-16.18.0.tgz) → [16.18.1](https://registry.npmjs.org/@azure/msal-common/-/msal-common-16.18.1.tgz): `src/authority/Authority.ts` rejects query/fragment authorities and tightens instance discovery; `client/AuthorizationCodeClient.ts` validates cloud and token endpoint before committing discovery state. `cache/CacheManager.ts`, `response/ResponseHandler.ts` and `client/SilentFlowClient.ts` align cache writes, lookups and renewal, including proof-of-possession key matching. `request/ClaimsUtils.ts` centralizes claims and broker capabilities. Invalid authorities or untrusted discovery responses can now fail. Habitat uses a fixed Microsoft origin with a validated tenant GUID and delegated refresh tokens, not custom authorities, cloud-switching code redemption, client credentials or on-behalf-of grants.

## Installation and trust

Compared [npm Node metadata](https://registry.npmjs.org/@azure%2fmsal-node) and
[Common metadata](https://registry.npmjs.org/@azure%2fmsal-common) and the four tarballs:

* All four SHA-512 integrity values matched. Both registry signatures on each verified against the [npm signing keys](https://registry.npmjs.org/-/npm/v1/keys) over `name@version:integrity`. Neither pair advertises provenance; the candidate attestation endpoints returned 404. Registry authentication does not prove a source build. Publisher, maintainer list and upstream repository are unchanged per package.
* Both remain MIT with byte-identical respective `LICENSE` files. Node's CommonJS bundle includes Common (also MIT); no npm bundled dependency tree, new package, install lifecycle hook or native addon. `jsonwebtoken` tightens from `^9.0.0` to `^9.0.3`, already locked at MIT 9.0.3. Common has no production dependencies. Node requirements remain `>=20` and `>=0.8.0` respectively, satisfied by integrations' own 22.24.0 (`runtime/profiles/integrations/artifact-lock.json`).
* Same npm bytes on linux-amd64 and linux-arm64, no new platform download or CPU filter. Node package: 485,161 → 490,646 bytes compressed; Common: 501,901 → 518,232. Together +21,816 download bytes and +128,109 unpacked bytes per target (tarball lengths and npm `unpackedSize`), not a measurement of the recompressed profile.

## Product reach and capabilities

`runtime/profiles/integrations/microsoft-native.mjs` imports `PublicClientApplication`
and `AuthError`. `importGrant` exchanges the single grant and checks account
identity on reload; `verifyGrant` forces silent renewal and classifies refusals;
`pinAccess` supplies Graph access for OneDrive/SharePoint folder inventory,
browsing, download and creation. The locked MS 365 MCP server's `dist/auth.js`
shares this MSAL copy for silent access to enabled Microsoft tools, including
shared mail (`internal/daemon/integrations/microsoft_server_linux.go`,
`internal/msmcp`). This does not upgrade rclone's own OAuth implementation
or the browser login stack.

No new user-facing capability to propose. The Common changes above improve
validation and token separation without new Graph permissions. They do not
introduce a new sign-in flow or require a new tool, setting or consent request.

## Bump and proof

1. In `runtime/profiles/integrations/`, set the exact pin in `package.json` and regenerate `package-lock.json` with `npm install --package-lock-only --ignore-scripts`. Review the root and top-level Node/Common records (versions, resolved URLs, integrity and dependencies). Keep the MCP server's `^7.1.1` resolution shared, Azure Identity's nested 6.0.1 and the nested browser Common untouched. Update `scripts/test-integrations-runtime.py` and the MSAL version in `docs/operations.md` under Integrations.
2. No separate MSAL constant in `internal/host/{integrations,release_closure}_linux.go`: the verifier checks npm closure against the packaged lock. No artifact-lock SHA-256, native notices, Rust crate/licence records, core or web lock edits. `scripts/integrations-runtime-build.py` collects npm licences and regenerates component/file records. Its `patch_ms365_scopes` targets the unchanged server, not MSAL; retain it and `ms-365-mcp-server-scopes.json` unchanged.
3. Per `docs/operations.md` (Build and verify runtime archives), run `scripts/build-profile-runtime.sh --target TARGET integrations NEW_OUTPUT` on each matching native architecture. Check `python3 scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME`, then generate a fresh `runtime-release manifest` with the matching core and new integrations descriptor to verify closure and renew archive/manifest digests. Run `go test ./internal/host -run 'TestIntegrationsClosure|TestReleaseClosure'` for verifier regressions.
4. Follow `TESTING.md` (Microsoft native single-grant qualification) on disposable payloads: run `bin/node microsoft-native.test.mjs` with its two fixture modules, then set `OH_TEST_MICROSOFT_RUNTIME` and `OH_TEST_RCLONE` for `go test -v -count=1 ./internal/daemon/integrations -run 'TestMicrosoftSingleGrantNativeRuntime|TestMicrosoftMCPToolsPinnedServer'`. These check grant handoff, rotation, scope patch and tool exposure, not live tenant consent.

Research check at `2b844bdf7`: in a disposable `npm ci --ignore-scripts`
tree replaced only the two top-level packages with the verified candidate
tarballs. All eight `microsoft-native.test.mjs` groups passed on digest-checked
Linux x64 Node 22.24.0, including guest isolation, refresh, reconnect, shared
mail and file operations. This was not a regenerated lock, patched archive,
arm64 run, Go qualification or live provider test.

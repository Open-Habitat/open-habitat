Verdict: safe-to-bump

The six new Teams operations are outside Habitat's explicit tool list and its
consent scopes. Structured output is off by default. The existing scope patch,
per-grant tool inventory and native authentication tests passed against the
published candidate. No new permission or product adaptation is needed.

## Compatibility and supply chain

- [0.205.0](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.205.0)
  adds optional response schemas. [0.205.1](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.205.1)
  improves paging guidance for counts and grouping; it does not fetch every
  page by default. The [source comparison](https://github.com/Softeria/ms-365-mcp-server/compare/a4ab2993708e8d0a28447b02e4bbc4faa43ac546...34191dea12e8c6a61854557329b7fa20d733cd85)
  also shows stricter control types (use `true`, not `"true"`, for `confirm`
  and `fetchAllPages`) and removal of property-level OData annotations.
  `nextLink`, `deltaLink` and `count` survive. Habitat does not construct
  string controls or depend on the removed fields.
- [0.206.0](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.206.0)
  adds reversible message deletion. Comparing the published `dist/endpoints.json`
  files found 374 → 380 distinct tools, none removed. Only `llmTip` and
  `descriptionOverride` changed on existing entries. Auth and token-cache
  modules are byte-identical. No breaking change for the current registration.
- [npm registry](https://registry.npmjs.org/@softeria%2fms-365-mcp-server):
  latest and not deprecated at inspection, published 2026-12-15 09:42 UTC,
  about two hours old. Same repository, maintainer list, publisher, CLI and
  Node requirement (>=20; `runtime/profiles/integrations/artifact-lock.json`
  pins 22.23.5). No install hooks or new runtime requirements. MIT licence
  text unchanged, no bundled node_modules, no dependency range change. A
  scratch lock regeneration left every transitive version and licence intact.
- Verified both tarballs' SHA-512 and both registry signatures per version
  over `name@version:integrity` with the same [npm key](https://registry.npmjs.org/-/npm/v1/keys).
  The [old](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.204.1)
  and [new attestations](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.206.0)
  bind the downloaded digests to the respective npm gitHeads in SLSA v1
  provenance. Candidate source: upstream main, `.github/workflows/release.yml`,
  commit `34191dea12e8c6a61854557329b7fa20d733cd85`. Checked payloads, not
  the independent Sigstore trust chain.
- Both linux-amd64 and linux-arm64 use the same [old tarball](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.204.1.tgz)
  and [candidate](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.206.0.tgz):
  451,079 → 464,085 bytes compressed; 2,414,269 → 2,644,175 unpacked
  (+229,906 before sealing). No new native module or per-target download.
  Optional keytar remains locked; `scripts/build-profile-runtime.sh` disables
  install scripts. These are package sizes, not final archive measurements.

## Mechanical bump and proof

In `runtime/profiles/integrations/`, run `npm install --save-exact --package-lock-only --ignore-scripts @softeria/ms-365-mcp-server@0.206.0`.
Expect the exact `package.json` dependency and only the root pin and server
version, URL and integrity in `package-lock.json`. Raise the version guard in
`ms-365-mcp-server-scopes.json` and the assertion in `scripts/test-integrations-runtime.py`.
All 16 existing `from` checks in `scripts/integrations-runtime-build.py:patch_ms365_scopes`
passed unchanged on candidate `dist/endpoints.json`. No other patch needed.
`internal/host/release_closure_linux.go:verifyNPMLock` takes the version from
the lock; no separate server constant. No artifact-lock SHA-256, adapter NOTICE,
Go notices, Rust crate/licence records, browser lock or core changes. Rebuild
integrations for npm licence inventory, file hashes and artifact metadata;
regenerate the release manifest.

- Ran in scratch: `npm ci --ignore-scripts` (190 packages), production scope
  patch with candidate version, `microsoft-native.test.mjs` and
  `OH_TEST_MICROSOFT_RUNTIME=<runtime> go test -count=1 ./internal/daemon/integrations -run TestMicrosoftMCPToolsPinnedServer`
  using the wrapper's Node invocation on 22.23.2. Passed, including shared
  mail reads and denied mailbox handling. Not a sealed build or live consent test.
- At bump time follow [TESTING.md](../../TESTING.md): run
  `python3 scripts/test-profile-runtime-build.py` and `go test ./internal/host -run 'TestMergeIntegrationTools|TestIntegrationsClosure'`.
  On each matching native architecture build with `scripts/build-profile-runtime.sh integrations`,
  run `scripts/test-integrations-runtime.py` against matching core, repeat the
  native and pinned-server tests on the disposable build and run
  `TestMicrosoftSingleGrantNativeRuntime` with pinned rclone. Verify each pair
  with `runtime-release manifest` per the [archive guide](../../docs/operations.md#build-and-verify-runtime-archives-development-releases).

## Product reach and separate proposals

`runtime/profiles/integrations/microsoft-native.mjs` uses the server for grant
import, cache reload, verification and refresh alongside rclone.
`internal/daemon/integrations/microsoft_linux.go` selects tools and scopes;
`microsoft_server_linux.go` binds the shared process. `internal/msmcp/areas.go`,
`mux_linux.go` and `shared_mail.go` filter discovery and dispatch for mail,
calendar, contacts, files, admin and Teams. Agents get the improved paging
hints without changing consent. Keep both features below out of the bump.

- **Teams:** [upstream implementation](https://github.com/Softeria/ms-365-mcp-server/commit/34191dea12e8c6a61854557329b7fa20d733cd85)
  adds delete and undo for chats, channel posts and replies. Existing send
  permission is insufficient. Only consider this after approval for delegated
  `Chat.ReadWrite` and `ChannelMessage.ReadWrite`: revise `internal/integrationapps/consent.go`,
  grant and reconnect handling, explicit tool lists and Teams area mapping.
  Test confirmation, message versus reply targeting and denial for existing
  read/send grants. Do not silently widen access.
- **Typed results:** [experimental structured output](https://github.com/Softeria/ms-365-mcp-server/blob/34191dea12e8c6a61854557329b7fa20d733cd85/README.md)
  adds `outputSchema` and parallel `structuredContent` for eligible read-only
  JSON calls. Trial `--structured-output` in `microsoftMCPArgs` only if a
  consumer needs it. Check relay forwarding, Pi consumption, text fallback for
  downloads and writes, and the extra bytes for discovery and paged results.

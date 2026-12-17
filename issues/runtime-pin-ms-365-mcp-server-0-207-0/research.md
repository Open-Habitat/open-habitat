Verdict: safe-to-bump

Raise the four version references below together. The candidate passed the
existing native adapter and tool registration tests with all 16 scope rules
unchanged. No new grant, tool or server flag is needed. In particular, do not
turn on `--no-delete` as part of this update: it would hide operations the
product already offers with approval.

## Installability and provenance

- At 11:46 UTC on 2026-12-17, [npm](https://registry.npmjs.org/@softeria%2fms-365-mcp-server)
  listed 0.207.0 as `latest`, not deprecated, published at 10:13 UTC that day.
  This leaves little field history. Comparing the two version records showed
  no change in maintainers, publisher, repository, scripts, dependencies or
  Node requirement (>=20). The [integrations Node pin](../../runtime/profiles/integrations/artifact-lock.json)
  is 22.23.5. Both tarballs have the same MIT licence file, no bundled
  dependencies and no install hooks. Resolving from the existing lock changed
  no transitive package or licence, including optional packages.
- Both downloads matched npm SHA-512. Both versions have two registry
  signatures apiece; the candidate's two use the same key. On the candidate
  install `npm audit signatures` verified 190 signed packages and 17
  attestations. The [publish and SLSA v1 statements](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.207.0)
  identify the downloaded digest. Provenance names the upstream `release.yml`
  workflow on main at `dc819d4e507f025eba6419d86c672ea72ae48b2c`, matching
  npm `gitHead` and the [release](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.207.0).
- linux-amd64 and linux-arm64 use the same JS package: 451,079 → 468,476
  bytes downloaded, 2,414,269 → 2,667,412 unpacked. These are package sizes,
  not measured archive deltas. No new native module or target download.
  Optional `keytar` remains locked; the [build](../../scripts/build-profile-runtime.sh)
  disables install scripts, including its prebuild fetch. Each target still
  needs its own locked Node download and native integrations build.

## Compatibility and product impact

The [seven-commit comparison](https://github.com/Softeria/ms-365-mcp-server/compare/v0.204.1...v0.207.0)
and published `dist/` show no removed endpoint or incompatible change to
Habitat's launch or cache interfaces. There are observable tool changes:

- [0.205.1](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.205.1)
  clarifies pagination for counts and grouping. String values such as `"true"`
  for `fetchAllPages` can now error instead of silently returning one page.
  Graph also strips field-prefixed OData annotations, retaining count and
  paging links. Direct tool schemas already ask for booleans.
- [0.206.1](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.206.1)
  declares attachment fields and infers missing `@odata.type`. In the shipped
  `dist/generated/client.js`, mail and calendar attachment bodies now require
  a string `name` (previously nullish). Handwritten calls omitting it may fail;
  Habitat passes through the tool schema rather than constructing those bodies.
  [0.206.2](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.206.2)
  selects `internetMessageId` for drafts and handles sent/deleted drafts on
  card reopen. Habitat does not enable MCP Apps.
- [0.207.0](https://github.com/Softeria/ms-365-mcp-server/pull/902) changes
  `dist/auth.js` to share operation filtering with tool discovery, defaulting
  `noDelete` to false. `dist/token-cache-storage.js` is unchanged. The
  [native adapter](../../runtime/profiles/integrations/microsoft-native.mjs)
  imports upstream internals for single-grant import, verification, refresh
  and Graph access, including shared mail and file transfers.
- [Registration](../../internal/daemon/integrations/microsoft_linux.go) uses
  an anchored allowlist plus `--allowed-scopes` for Outlook mail, calendar,
  contacts, four optional shared-mail reads, OneDrive/SharePoint and Teams.
  The only six added endpoints are outside that list. Keep the explicit list,
  [area mapping](../../internal/msmcp/areas.go), [dispatch checks](../../internal/msmcp/mux_linux.go)
  and provider grants: upstream describes scope filtering as narrowing, not
  authorization.

## Bump and checks

In `runtime/profiles/integrations/`, raise `package.json`, regenerate
`package-lock.json` with `npm install --package-lock-only --ignore-scripts`
(root pin and server version, URL and integrity only), and raise `version` in
`ms-365-mcp-server-scopes.json`. Update the exact assertion in
[scripts/test-integrations-runtime.py](../../scripts/test-integrations-runtime.py).
The [builder](../../scripts/integrations-runtime-build.py) patches
`dist/endpoints.json` after checking version, uniqueness and original metadata,
and inventories npm licences and file digests. No other source patch, artifact-lock
SHA-256, static NOTICE, Go notice, crate/licence record, browser lock or core
pin changes. The [release verifier](../../internal/host/release_closure_linux.go)
has no separate version constant for this server.

At `652fbd543`, a disposable linux-amd64 install using the SHA-256-checked
pinned Node passed `npm ci --ignore-scripts`, the builder's actual scope patch
with only its version updated, and, with equivalent wrappers, both
`bin/node microsoft-native.test.mjs` and `OH_TEST_MICROSOFT_RUNTIME=$RUNTIME go test -count=1 ./internal/daemon/integrations -run '^TestMicrosoftMCPToolsPinnedServer$'`.
This covers synthetic cache rotation, shared reads, file operations, tool
membership, scopes and areas, not live consent or a sealed archive.

For the bump follow [TESTING.md](../../TESTING.md#integration-tools-and-microsoft-native-single-grant-qualification):
run `python3 scripts/test-profile-runtime-build.py`, then on each native target
build `./scripts/build-profile-runtime.sh integrations OUT` and check
`python3 scripts/test-integrations-runtime.py OUT CORE_RUNTIME`. Repeat the
native and catalog tests there and add `TestMicrosoftSingleGrantNativeRuntime`
with `OH_TEST_RCLONE` set to the pinned binary. Regenerate `artifact.json`,
`integrations.tar.gz` and the matching target's `release.json` via the
[manifest closure check](../../docs/operations.md#build-and-verify-runtime-archives-development-releases).
Full archives, arm64 and the rclone round trip were not tested here.

## Separate proposals, not bump work

- [No-delete mode](https://github.com/Softeria/ms-365-mcp-server/blob/v0.207.0/src/lib/destructive-ops.ts)
  hides HTTP DELETE and Graph batch, **not** destructive POSTs such as Teams
  soft-delete. Only offer it as a narrower tool selection, with registration
  and discovery/dispatch tests, never as a data-loss guarantee.
- [0.206.0](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.206.0)
  adds soft-delete and restore for Teams chats, channel posts and replies.
  Keep these excluded pending a consent decision on `Chat.ReadWrite` and
  `ChannelMessage.ReadWrite`, explicit registration and area mapping, browser
  approval and denial tests.
- [0.205.0](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.205.0)
  offers experimental `--structured-output` for eligible JSON reads. Enable
  only for a typed consumer after testing `outputSchema`, `structuredContent`
  and size limits through the mux and Pi: the text copy remains.

Verdict: safe-to-bump

The existing Microsoft registration and all 16 scope overrides work with
0.206.2. No new permission, tool or output mode needs enabling. This is a
four-file pin update, not just a change to `package.json`.

## Installability and supply chain

- The [npm registry record](https://registry.npmjs.org/@softeria%2fms-365-mcp-server)
  showed 0.206.2 as `latest`, not deprecated, published 2026-12-16 21:12 UTC
  (under two hours old at inspection). Little field history yet. Compared
  with 0.204.1, the maintainer list, publisher, repository, MIT licence,
  Node requirement (>=20), scripts and dependency declarations are unchanged.
  No install hooks or bundled dependencies. The tarballs have identical
  LICENSE files. Resolving against the existing integrations lock changed
  no transitive package or licence, including optional dependencies.
- Both downloads matched npm SHA-512. On the candidate scratch install,
  `npm audit signatures` verified 190 registry-signed packages and 17
  attestations. The candidate has two signatures under the same registry
  key, not two independent publishers. Its [SLSA v1 attestation](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.206.2)
  names the downloaded digest and the upstream `release.yml` workflow on
  main at `c6602021491f9cc1dc2c6dd383cde6c312ceefb5`, matching npm `gitHead`.
- Both linux-amd64 and linux-arm64 use the same JS tarball: 451,079 →
  467,490 bytes compressed; 2,414,269 → 2,664,554 unpacked (+250,285).
  These are package sizes, not measured archive deltas. No new native
  module or target download. Optional `keytar` remains locked; the builder
  disables install scripts, including its prebuild fetch. Each target still
  needs its own [locked Node 22.23.5](../../runtime/profiles/integrations/artifact-lock.json)
  and native [integrations build](../../scripts/build-profile-runtime.sh).

## Behaviour and affected features

The [upstream comparison](https://github.com/Softeria/ms-365-mcp-server/compare/v0.204.1...v0.206.2)
shows no removed CLI or auth interface. The published `dist/auth.js` and
`dist/token-cache-storage.js` are byte-identical. These are private imports
of [the native adapter](../../runtime/profiles/integrations/microsoft-native.mjs)
for grant import, cache refresh and verification alongside rclone.

- [0.205.1](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.205.1)
  clarifies pagination for counts and grouping. Non-boolean controls such
  as string `"true"` for `fetchAllPages` can now error instead of silently
  returning one page. Graph also strips field-prefixed OData annotations,
  retaining count and paging links. Direct tool schemas already use booleans.
- [0.206.1](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.206.1)
  declares attachment fields and infers missing `@odata.type`. In the shipped
  `dist/generated/client.js`, mail and calendar attachment bodies now require
  a string `name` (previously nullish). Old hand-written calls omitting it
  may fail. Habitat exposes the server's schema, not a fixed attachment
  request builder. [0.206.2](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.206.2)
  adds `internetMessageId` to draft selections and handles sent/deleted
  drafts on card reopen. Habitat does not enable MCP Apps.
- [Microsoft registration](../../internal/daemon/integrations/microsoft_linux.go)
  combines an anchored tool list with grant filtering for Outlook mail,
  calendar, contacts, four optional shared-mail reads, OneDrive/SharePoint
  and Teams. [Area routing](../../internal/msmcp/areas.go) and the
  [multiplexer](../../internal/msmcp/mux_linux.go) therefore need no new
  entries. Upstream explicitly describes `--allowed-scopes` as narrowing,
  not an authorization boundary; keep the explicit list and provider grants.

## Bump and proof

In `runtime/profiles/integrations/`, set the exact dependency in `package.json`,
regenerate `package-lock.json` with `npm install --package-lock-only --ignore-scripts`
(root pin and server version, URL and integrity only), and raise `version` in
`ms-365-mcp-server-scopes.json` without changing the rules. Update the exact
assertion in [test-integrations-runtime.py](../../scripts/test-integrations-runtime.py).
The [builder](../../scripts/integrations-runtime-build.py) patches only
`dist/endpoints.json`, checking version, uniqueness and original metadata.
It inventories npm licences and file digests during packaging. No edits to
artifact-lock SHA-256s, NOTICE, Go notices, Rust crate/licence records, browser
lock, core pins or [host verifier](../../internal/host/release_closure_linux.go):
there is no separate host constant for this npm version.

At `f3b31faaa`, a disposable amd64 copy passed `npm ci --ignore-scripts`,
the actual builder patch with only the version adjusted, and, using the
SHA-256-checked pinned Node and equivalent server wrapper, both
`bin/node microsoft-native.test.mjs` and `OH_TEST_MICROSOFT_RUNTIME=$RUNTIME go test -count=1 ./internal/daemon/integrations -run '^TestMicrosoftMCPToolsPinnedServer$'`.
These exercise synthetic cache rotation, shared reads, file operations,
registration, scopes and area coverage, not live Microsoft consent.

For the bump, repeat on each native built profile per [TESTING.md](../../TESTING.md):
run `python3 scripts/test-profile-runtime-build.py`, build with
`./scripts/build-profile-runtime.sh integrations OUT`, run
`python3 scripts/test-integrations-runtime.py OUT CORE_RUNTIME`, repeat the
native and catalog tests and add `TestMicrosoftSingleGrantNativeRuntime`
with `OH_TEST_RCLONE` set to the pinned binary. Regenerate `artifact.json`,
`integrations.tar.gz` and the matching target's `release.json` through the
[manifest closure check](../../docs/operations.md#build-and-verify-runtime-archives-development-releases).
Full archives, arm64 and the rclone round trip were not tested here.

## Separate proposals, not bump work

- [0.205.0](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.205.0)
  offers experimental `--structured-output` for eligible JSON reads. Only
  enable for a typed consumer after testing `outputSchema` and
  `structuredContent` through the mux and Pi, including result limits:
  the text copy remains, doubling the body.
- [0.206.0](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.206.0)
  adds six Teams soft-delete/restore tools for chats, channel posts and
  replies. Keep them excluded. Supporting them would require a consent
  decision for `Chat.ReadWrite` and `ChannelMessage.ReadWrite`, registration
  and area changes, explicit browser approval and denial tests. Existing
  read/send grants are not those permissions.

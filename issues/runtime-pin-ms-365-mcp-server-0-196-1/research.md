Verdict: safe-to-bump

# Microsoft 365 MCP server 0.191.0 → 0.196.1

Assessed 2026-12-03 against product revision `c836c1ec05d324dbea5246787e7a1a1d4436e54f`. This is a mechanical runtime update **including the existing scope-patch version guard and smoke-test expectation**, not permission to enable new tools or options. Candidate installation, native authentication fixtures and the product's real MCP catalogue/dispatch test passed in scratch. Neither target's complete runtime archive was built in this research.

## 1. Installability and upstream changes

### Release and compatibility

Registry `latest` was **0.196.1**, published **2026-12-03 09:22:12.270 UTC**, approximately 17 minutes old at the 09:39 UTC metadata review. Neither baseline nor candidate was deprecated. It is not superseded in the observed registry metadata; its short age means little production soak, not a discovered defect. GitHub's rendered releases listing lagged at 0.196.0, so registry metadata and the successful tag comparison, rather than that listing, establish the candidate. [U1–U3]

Both packages require **Node >=20**, declare MIT, and use the same repository and identical direct/optional dependency ranges. Integrations actually pins **Node 22.23.5** for both targets in `runtime/profiles/integrations/artifact-lock.json`; this satisfies the engine. The older Node version mentioned in `TESTING.md` is not the archive input. No new CPU/OS restrictions, install lifecycle scripts or bundled-dependency declarations appear in the candidate. [U1, U2; product artifact lock]

The 14-commit upstream comparison contains no declared breaking release. Relevant changes are: [U3]

- 0.191.1–0.191.2: fix substitution of numbered/prefix-overlapping path parameters and stop mistakenly consuming similarly named non-path arguments.
- 0.192.0: optional `If-Match` on `upload-file-content`, `create-upload-session`, and `move-rename-onedrive-item`.
- 0.193.0: seven SharePoint/document-library read tools; supported list queries send the non-indexed-query preference. List-item query validation now refuses unsupported `$skip`, `$count`, `$search`.
- 0.193.1–0.193.4: pin Graph generation inputs; do not report an Outlook attachment uploaded until completion; review draft attachments before sending in the upstream mail app; correct local-account storage/pinning in trusted-proxy mode. An empty `MS365_MCP_OAUTH_TOKEN` now means unset.
- 0.194.0: opt-in strict rejection of unrecognized tool arguments, default unchanged.
- 0.195.0: `read-mail-text` can search/filter all folders when neither message IDs nor a folder is supplied; an entirely unconstrained request is still refused.
- 0.196.0: opt-in default calendar timezone, per-call timezone wins, unset remains UTC. Blank/non-string per-call timezone is treated as absent; invalid configured defaults refuse startup.
- 0.196.1: clarify own versus shared mailbox/calendar descriptions, calendar-view date offsets and availability of filtered tools. Upstream CI also reduces workflow token permissions and updates development dependencies.

These are observable improvements, but no product adaptation is required: Open Habitat uses local stdio MSAL, not trusted-proxy HTTP authentication; it supplies an explicit tool allowlist and scope filter; it does not enable strict parameters or configure the new default timezone. The newly stricter list-item query tool is not in its allowlist. No endpoint tool was removed. Native auth/cache exports used by the product remain usable, as tested below. [U3; `internal/daemon/integrations/microsoft_linux.go`, `runtime/profiles/integrations/microsoft-native.mjs`]

### Supply chain and licences

Downloaded both npm tarballs and independently matched their SHA-512 registry integrity values. Candidate integrity is:

```text
sha512-xfV/FqAbxPXRbTQ7+xG+KjvDBsVkqgZGR84GM+cmv4t/LbFEAtRfTeFE0NFFqFtxsRCT/gtWdqbKnuQRq89MLQ==
```

Both releases have registry signatures and SLSA v1 provenance metadata. Candidate attestation names the existing repository's `.github/workflows/release.yml`, `refs/heads/main`, GitHub-hosted runner and commit **`b7a41ad27708e0d4e22128fc0db4064844bb1b21`**, matching npm `gitHead`; its subject digest matches the downloaded archive. `npm audit signatures` on the scratch candidate installation succeeded: **190 packages with verified registry signatures, 17 with verified attestations**. This verifies publication evidence, not absence of malicious code or vulnerabilities. The version records' maintainer lists and repository fields are unchanged; no ownership transition is evidenced by those records, but they are not a complete ownership audit. [U1, U2, U4]

A scratch lock regeneration starting from the product lock changed only the root dependency pin and the `node_modules/@softeria/ms-365-mcp-server` record: **zero transitive packages added, removed or changed**. Both tarballs' MIT `LICENSE` files are byte-identical. No bundled npm dependency is declared and no new native binary is in the candidate tarball. Consequently the shipped dependency licence declarations remain the existing MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, Python-2.0 and existing alternative licence expressions; this is not a blanket MIT claim for the archive. Existing dependency licence files must still be retained by the builder. [U1, U2; product package lock and scratch lock comparison]

### Both archive targets and size

The server is target-neutral JavaScript/data. Its npm compressed tarball grows **434,795 → 442,909 bytes** (+8,114); registry unpacked size grows **2,318,698 → 2,368,219 bytes** (+49,521), with **108 → 109 files**. The added file is `dist/lib/default-timezone.js`. These are package sizes, **not measured complete-runtime archive sizes**. [U1, U2; downloaded tarballs]

The unchanged optional `keytar@7.9.0` is the lock's only install-script package. `npm ci --ignore-scripts` suppresses its native build/prebuilt download; the product explicitly sets `MS365_MCP_USE_KEYTAR=false`. Do not enable scripts to make this bump work. The unchanged Azure optional packages remain locked too. The builder retains applicable optional packages even when unused. There are no new per-target downloads or native-module requirements introduced by this update; the existing target-specific Node and other integration binaries remain separate locked inputs. Both linux-amd64 and linux-arm64 still need native builders and closure verification. Only the amd64 candidate was executed here. [Product `scripts/build-profile-runtime.sh`, `scripts/integrations-runtime-build.py`, package/artifact locks, `microsoft_linux.go`]

## 2. Bump work and proof required

Change only these pin-related inputs in the eventual implementation:

1. `runtime/profiles/integrations/package.json`: raise the exact version.
2. Regenerate its `package-lock.json` with `npm install --package-lock-only --ignore-scripts`; review that the observed minimal diff remains minimal, since resolution can change later.
3. Raise `version` in `runtime/profiles/integrations/ms-365-mcp-server-scopes.json`. **Retain all 16 patches unchanged.** Every candidate endpoint still matches its exact `from` value, and the actual `patch_ms365_scopes` function successfully applied all entries with only the in-memory version changed. A pin/lock-only edit would fail the build's version guard. This guard update is mechanical, not a new patch design.
4. Raise the explicit expected server version in `scripts/test-integrations-runtime.py`.

No ms-365-specific hardcoded version was found in the host release verifier: it checks the packaged npm closure against its lock. Do **not** change `CoreAgentTools`, Pi/web-search versions, Node/artifact-lock SHA-256s, browser lock, Ubuntu requirements, Rust crate records, or Go tool notices for this npm-only update. No extra source patch is needed. The generated integrations payload must regenerate its package/patch locks, complete component/file digests and retained licence inventory; the resulting `integrations.tar.gz`, `artifact.json` and release manifest/digest change. These generated archive records are distinct from the unchanged checked-in non-npm `artifact-lock.json`. [Product builder, `internal/host/release_closure_linux.go`, `docs/operations.md` “Build and verify runtime archives”]

Focused implementation checks:

- `python3 scripts/test-profile-runtime-build.py`: target-lock invariants and exact scope-patch acceptance/refusal.
- Run `microsoft-native.test.mjs` with the candidate installed beside its production helper and `synthetic-entra.mjs`, using the pinned Node and private synthetic HOME/TMPDIR: native import, identity refusal, refresh and cache behavior.
- Run `TestMicrosoftMCPToolsPinnedServer` in `./internal/daemon/integrations` with `OH_TEST_MICROSOFT_RUNTIME` pointing to the candidate runtime. It checks presets against the deliberate allowlist, actual MCP listing and denied dispatch, per-grant Teams/file visibility and file-write adapters. Do not count its default skip as coverage.
- Build integrations natively for **each** target using `scripts/build-profile-runtime.sh --target <target> integrations <new-absolute-output>`; run `scripts/test-integrations-runtime.py` with the built payload as its script expects. Use `TestMicrosoftSingleGrantNativeRuntime` with both `OH_TEST_MICROSOFT_RUNTIME` and the locked `OH_TEST_RCLONE` for the fuller synthetic provider journey.
- Run the affected integration/relay/permission tests and host `TestReleaseClosure` checks; generate/verify a release manifest with matching-target core plus rebuilt integrations as documented. A documentation check or scratch npm install does not establish archive closure or real provider acceptance.

## 3. Product features affected

- **Microsoft account sign-in, immutable account identity, refresh, reconnect:** `runtime/profiles/integrations/microsoft-native.mjs`, `microsoft-native-cli.mjs`; `internal/daemon/integrations/microsoft_linux.go`, `microsoft_name_linux.go`, `microsoft_server_linux.go`. These use upstream auth/cache modules and the account-pinned MCP subprocess.
- **Outlook mail, calendar and contacts tools:** the explicit `microsoftOutlookTools` catalogue in `microsoft_linux.go`; notably attachment upload completion, calendar parameter guidance and all-folder `read-mail-text`.
- **OneDrive/SharePoint file reads and writes, Teams reads/sends:** `microsoftFileTools`, `microsoftFileWriteTools`, `microsoftTeamsTools`, `microsoftTeamsSendTools` and the scope patch. Existing writes gain optional ETag preconditions; new library tools are not automatically exposed.
- **Per-area relay and send approval:** `internal/msmcp/areas.go`, `mux_linux.go`, `relay_linux.go`, `internal/daemon/microsoft-permission.mjs` and `microsoft_permission_linux.go`. These boundaries remain authoritative; an upstream catalogue or mail-app change does not authorize bypassing them.
- **Runtime redistribution/installation:** the integrations builder and `internal/host/integrations_linux.go`/release closure. No browser contract or UI change is required for the bump.

## 4. Optional capabilities — separate proposals, not bump scope

1. **ETag-aware file edits:** already-allowed write tools gain optional `If-Match`. Add agent guidance to obtain/pass ETags and surface Graph 412 as a conflict rather than retrying an unconditional overwrite; extend synthetic write-adapter tests for header forwarding and conflict handling. No tool-list expansion is needed. [U3]
2. **Document-library metadata:** consider the seven new reads (`get-drive-list`, `list-drive-list-columns`, `list-drive-list-items`, `get-drive-item-list-item`, `list-sharepoint-site-columns`, `list-sharepoint-site-content-types`, `list-sharepoint-list-content-types`). This requires deliberate allowlist and `internal/msmcp/areas.go` updates, review of scopes/consent and existing broad-grant patches, agent guidance and grant/denial tests. Never widen via an upstream preset. [U3]
3. **Account-wide mail search:** `read-mail-text` already passes the product allowlist. Guidance can advertise omitted `folderId` with search/filter; test that this intentionally searches the whole mailbox rather than assuming a selected folder. No new permission by itself. [U3]
4. **Calendar default zone and strict arguments:** opt-in product settings would need a defined owner, validated configuration, subprocess option forwarding, instructions and regression tests. Keep current UTC/default permissive behavior during the bump. [U3]

## 5. Evidence and limits

Executed without changing tracked runtime inputs:

- Registry/tag comparison, tarball integrity and licence comparisons; scratch lock regeneration and `npm ci --ignore-scripts`: passed.
- `npm audit signatures`: passed as quantified above; not a vulnerability-audit claim.
- Actual scope patch on candidate endpoints, version changed only in memory: passed.
- Production native helper's synthetic test against candidate: passed, including a repeat with SHA-256-verified **Node 22.23.5 linux-amd64** from the product artifact lock.
- `OH_TEST_MICROSOFT_RUNTIME=<scratch-candidate> go test ./internal/daemon/integrations -run '^TestMicrosoftMCPToolsPinnedServer$' -count=1`: passed with the patched candidate and pinned Node. Scratch wrappers provide the normal runtime entrypoints; this is not a sealed-archive test.
- `python3 scripts/validate-project-view.py` and staged `git diff --check`: passed for this report-only change.

Not run: arm64 execution, complete archive builds, installed-host/foreign-UID acceptance, live Microsoft authentication or Graph calls, full clean gate. Those are not silently inferred from synthetic tests. No decision or new issue was needed, and this report changes no pin or permission boundary.

## Sources

- **U1:** npm complete registry metadata (version records, publication times, dist-tags): <https://registry.npmjs.org/@softeria%2fms-365-mcp-server>.
- **U2:** exact published artifacts: <https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.191.0.tgz> and <https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.196.1.tgz>. Compared package metadata, licence, endpoints and distributed files.
- **U3:** upstream release comparison and commit explanations: <https://github.com/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.196.1>; machine-readable diff: <https://api.github.com/repos/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.196.1>. The tagged source and commit messages supply the change history; a root `CHANGELOG.md` fetch returned 404.
- **U4:** candidate publication/provenance attestations: <https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.196.1>; referenced build: <https://github.com/Softeria/ms-365-mcp-server/actions/runs/47074636291/attempts/1>.
- Product sources are the repository paths named in each section, at the revision above; testing/build requirements come from `TESTING.md`, `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md` and `docs/operations.md`.

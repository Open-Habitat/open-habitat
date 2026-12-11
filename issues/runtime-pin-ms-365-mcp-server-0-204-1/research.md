Verdict: safe-to-bump

# Microsoft 365 MCP server 0.191.0 → 0.204.1

The candidate is installable and the existing Microsoft integration passes its
pinned-server contract checks against it. Raise the npm pin and lock, retarget
the existing scope patch, and update the packaging test's version assertion.
No product authority, account format, enabled-tool list or permission change is
needed. This is **not** a claim that upstream behavior is identical: several
agent-visible result and query-validation changes are described below. The
product passes those results and schemas through rather than decoding their
old shapes.

Research baseline: product commit `4d62e4411`. Only this report changes the
repository; candidate installations, lock experiments and patched payloads were
disposable. Sources are listed at the end and cited by identifier below.

## 1. Installability and supply chain

### Release and compatibility

Registry metadata identifies `0.204.1` as `latest`, not deprecated, published
**2026-12-10 21:39:02 UTC**; `0.191.0` was published on November 23. The candidate
was less than one day old when inspected, so there is little deployment history.
The GitHub comparison contains 26 commits, and the final release fixes Teams
query-option declarations. No later stable release was advertised at inspection.
Recheck that fact when executing the bump. [U1, U2, U3]

Both packages declare Node `>=20`, ESM and the same `dist/index.js` executable.
The integration archive actually pins **Node 22.23.5**, on both targets (use
`runtime/profiles/integrations/artifact-lock.json`, not the older version in
some test instructions). No Python, Rust, browser or OS requirement was added.
The existing dependency graph includes packages requiring Node 22, already
satisfied by this pin. [U1; local artifact and npm locks]

There is no declared breaking release in the interval, but these compatibility
changes matter to agents using existing tools:

- `read-mail-text` can search across folders, accepts ordering and pagination,
  and reports a paginated result with `messages`, `more` and `@odata.nextLink`.
  Recipient lists now default to ten entries each, with `toMore`/`ccMore`
  counts; `maxRecipients` can request up to 500. A consumer must not interpret
  a capped list as a complete recipient inventory.
- Reply/forward draft creation returns a compact default field selection,
  rather than the whole quoted thread. The relevant draft/update tools accept
  `select`; empty selections are omitted.
- Query parameters now use their generated Graph wire names. Unsupported
  `$` options are rejected rather than silently dropped or passed through.
  `list-team-channels`, which Habitat exposes, now permits only `filter` and
  `select`; `top` is rejected before Graph. The separate `--strict-params`
  option is opt-in and is not enabled by Habitat.
- Attachment uploads require completion before success; numbered path
  placeholders are substituted correctly. Empty OAuth-token environment
  values now mean unset. Local account pinning is honored in trusted-proxy
  startup. Default-timezone and account-specific scope ceilings are optional;
  Habitat sets neither, and its existing pinned-account/cache path remains
  in use. [U2, U3, U4]

These do not require a Habitat result-schema migration: tool results are
forwarded as JSON in `internal/msmcp/mux_linux.go`, while tool schemas come from
the server. The fixed allowlists in
`internal/daemon/integrations/microsoft_linux.go` and `internal/msmcp/areas.go`
prevent new upstream endpoints becoming available silently. The candidate
passes `TestMicrosoftMCPToolsPinnedServer`, including the existing Outlook
preset comparison, permitted scope sets, file mutators and area membership.

### Dependencies, licensing and authenticity

The production and optional dependency declarations are **identical** in the
two published manifests. Starting from Habitat's current lock and updating
only the root dependency in a disposable copy with
`npm install --package-lock-only --ignore-scripts --no-audit --no-fund` changed
exactly the root dependency entry and the server's own lock record: **no added,
removed or updated transitive packages** among 190 dependency records. Upstream
updated development tooling and added a pinned generator dependency; those do
not enter Habitat's installed production graph. [U1, U2; lock comparison]

The server remains MIT and its shipped `LICENSE` is byte-identical. Neither
manifest declares bundled dependencies. The unchanged transitive lock retains
MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, Python-2.0, 0BSD and the existing
alternative-license expressions. There is no new licence obligation caused by
this update; retain the complete per-package licence inventory rather than
calling the whole archive MIT. [U1; tarball comparison; local npm lock]

Registry version records show the same repository URL, maintainer list and
publisher identity at both endpoints. That comparison is not a historical
account-ownership audit. Neither server manifest has a lifecycle install
script. The only `hasInstallScript` package in the unchanged resolved graph is
optional `keytar@7.9.0`; Habitat's `npm ci --ignore-scripts` suppresses it.
[U1; `scripts/build-profile-runtime.sh`]

Both tarball SHA-512 digests were independently matched to registry integrity.
The candidate's integrity is:

```
sha512-h+QyLa6OAWw2+T67Si0DQ66kkvnOEHAKZwv7gJCEm5nRskG8qYFll/BgmG+N2l3LFlXCiaxrb8V9mjzBvQ3N9Q==
```

Both registry records carry signatures and SLSA-v1 provenance pointers.
`npm audit signatures` on the candidate installation succeeded: **190 verified
registry signatures and 17 verified attestations**. The candidate's fetched
provenance names the upstream `.github/workflows/release.yml`, GitHub-hosted
Actions, commit `a4ab2993708e8d0a28447b02e4bbc4faa43ac546`, and a subject digest
matching the downloaded tarball. This is provenance verification, not a
vulnerability audit or proof that the source is harmless. No unexpected
publisher/repository/dependency/script change was found. [U1, U5; npm check]

### Both archive targets and size

The package is JavaScript/data with no target-specific tarball. The compressed
npm artifact grows from **434,795 to 451,079 bytes** (+16,284); registry unpacked
size grows from **2,318,698 to 2,414,269 bytes** (+95,571), with 108 → 110 files.
These are npm-package sizes, **not measured complete runtime archive sizes**.
[U1; downloaded artifacts]

Both `linux-amd64` and `linux-arm64` therefore get the same package delta and
unchanged transitive graph. Their existing Node archives remain different and
digest-pinned; no new per-target download is introduced. Optional keytar was
already present. Its install script is disabled and Habitat explicitly sets
`MS365_MCP_USE_KEYTAR=false`; the script-disabled candidate installation
contained no `.node` files. Do not enable keytar or run lifecycle scripts as
part of the bump. Full archive compression, manifests and target execution
still need the normal native builds on **each** architecture. Only amd64
candidate execution was tested here. [Local builder, artifact lock,
`microsoft_linux.go`; scratch installation]

## 2. Bump work and proof required

### Inputs that must change

1. Set `runtime/profiles/integrations/package.json` to `0.204.1`; regenerate
   its `package-lock.json` with scripts disabled, preserving the existing
   transitive resolutions. Review the two-record lock delta described above.
2. Change the version in
   `runtime/profiles/integrations/ms-365-mcp-server-scopes.json` to `0.204.1`.
   All **16** existing tools' `from` metadata still matches the candidate
   exactly. The existing `patch_ms365_scopes` function successfully applied
   the version-retargeted patch in scratch. Keep every replacement scope;
   upstream has not removed the need for the patch. A pin-only edit without
   this version update fails the builder intentionally.
3. Update the hardcoded `0.191.0` assertion in
   `scripts/test-integrations-runtime.py`. There is no corresponding hardcoded
   Softeria version in `internal/host/release_closure_linux.go`; it checks npm
   component versions against their native lock.

These are mechanical bookkeeping, not a new patch design. No other carried
source patch applies to this package. The bridge patch in the core runtime is
unrelated. [Local builder and tests]

### Records that rebuild, and records that stay unchanged

Rebuild `integrations.tar.gz` on both native targets. The sealer must regenerate
component/file digests and licence membership, including the changed npm
package and scope metadata; regenerate the release manifest and its SHA-256.
Do not reuse an old integrations archive under the new pin. Existing npm
licence texts are copied into the closure by the builder. [Local
`scripts/integrations-runtime-build.py`, `scripts/profile-runtime-build.py`;
`docs/operations.md`, runtime archive section]

The checked-in integrations **`artifact-lock.json` SHA-256 pins do not change**:
they cover Node and native downloads, not this npm package. Its tarball is
pinned by npm's SHA-512 integrity instead. No changes are needed to the core npm
lock, browser lock, Ubuntu requirements, Rust Cargo/crate licence records,
Go-binary third-party notices, `CoreAgentTools`, core verifier version constants,
or browser revision. The rebuilt npm component records are distinct from those
unrelated source locks. [Local locks and release verifier]

### Focused acceptance for the implementation

- Run `python3 scripts/test-profile-runtime-build.py` and the affected
  release-closure/`TestIntegrationsClosure` tests in `internal/host`.
- On **each native target**, run
  `scripts/build-profile-runtime.sh integrations NEW_OUTPUT`, then
  `python3 scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME`.
  Construct and verify the full manifest alongside a matching core archive
  as documented in `docs/operations.md`.
- Against the disposable built payload, run its Node with the synthetic
  `microsoft-native.test.mjs` fixture. Set `OH_TEST_MICROSOFT_RUNTIME` to that
  payload's `runtime/` and run `TestMicrosoftMCPToolsPinnedServer` and the
  focused `internal/daemon/integrations` suite. With the pinned rclone set in
  `OH_TEST_RCLONE`, also run `TestMicrosoftSingleGrantNativeRuntime`.
- Run affected `internal/msmcp` and `internal/secrets` checks if the bump
  implementation changes relay or companion code; no such change is proposed.
  A production release still requires its integrated clean gate. Neither this
  research nor synthetic tests establish live Microsoft consent or cross-UID
  installation behavior. [Local `TESTING.md`]

### Evidence actually obtained

- Registry, both tarballs, all intervening release notes and the source compare
  were inspected; tarball integrities and unchanged licence bytes matched.
- Disposable lock-only update and script-disabled `npm ci`: passed; zero
  transitive changes. `npm audit signatures`: passed as described above.
- Scope-patch preconditions and application to the candidate: passed.
- `./scripts/test-focused.sh --area go --go-package
  ./internal/daemon/integrations` with the candidate scratch runtime: passed.
  That initial run used Node 22.23.2. It did **not** supply `OH_TEST_RCLONE`,
  so the native single-grant/rclone test remained skipped.
- Downloaded the exact amd64 Node **22.23.5** archive and verified its SHA-256
  against the product lock. With that Node, reran the synthetic native-adapter
  test and `go test -count=1 -v ./internal/daemon/integrations -run
  '^TestMicrosoftMCPToolsPinnedServer$'`: both passed against candidate bytes
  and the retargeted scope patch. An initial adapter invocation lacked a
  copied fixture; it was corrected before the successful runs.
- Report validation: `python3 scripts/validate-project-view.py` and
  `git diff --check` passed.
- No complete runtime archive build, arm64 execution, live-account test or
  vulnerability audit was performed. The scratch runtime is not a sealed
  release archive and does not qualify installation.

## 3. Product features affected

| Feature | Product paths and effect |
| --- | --- |
| Outlook mail, calendar and contacts | `internal/daemon/integrations/microsoft_linux.go` registers the fixed tool surface and supplies the agent skill; `internal/msmcp/areas.go` groups it. Existing mail tools gain pagination/compact results; calendar calls gain optional timezone support. |
| OneDrive and SharePoint files | The same registration code plus `ms-365-mcp-server-scopes.json` retain scope selection. Existing file-write tools gain optional ETag preconditions. New SharePoint tools remain excluded. |
| Teams reading and sending | `microsoftTeamsTools`/`microsoftTeamsSendTools` in `microsoft_linux.go`; stricter channel query validation and path substitution fixes reach these calls. |
| Sign-in, native cache import and refresh | `runtime/profiles/integrations/microsoft-native.mjs` directly imports upstream AuthManager/cache exports; `internal/secrets/microsoft_signin_linux.go` and `microsoft_store_linux.go` own the companion-side flow. Synthetic native tests passed with unchanged adapter code. |
| Process multiplexing and per-call approval | `internal/msmcp/{client_linux,mux_linux,approval}.go`, `internal/secrets/microsoft_linux.go`, and `internal/daemon/microsoft-permission.mjs` retain filtering/approval. New upstream tools are not automatically granted. |
| Installation and packaging | `scripts/{build-profile-runtime.sh,integrations-runtime-build.py,test-integrations-runtime.py}` and `internal/host/{integrations_linux,release_closure_linux}.go` carry and verify the npm closure. No browser contract or generated browser schema needs regeneration. |

## 4. Separate capability proposals — not part of the bump

1. **Richer SharePoint reads:** seven document-library/list/column/content-type
   endpoints and two site-page endpoints were added. Review their actual scope
   alternatives, then explicitly place approved reads in Habitat's file
   allowlist and area map, extending scope/visibility tests. Do not silently
   add them through a broad upstream preset. [U2, U3]
2. **Delegated non-default calendars:** upstream adds `list-shared-calendars`
   and `get-shared-specific-calendar-view`. Supporting these requires an
   explicit delegated-calendar product/consent decision, shared permission
   handling and area/allowlist tests; the ordinary calendar preset comparison
   still passes without them. [U2, U3]
3. **Safer concurrent file edits:** the existing upload, upload-session and
   move/rename tools now accept `If-Match`. No enabling code is needed, but a
   deliberately supported edit workflow could teach agents to retain ETags
   and test stale-write refusal instead of overwriting concurrent edits. [U2]
4. **Smaller and more complete search results:** existing `read-mail-text`
   automatically gains whole-mailbox search, ordering, pagination and recipient
   caps. A focused skill improvement could explain pagination/completeness.
   Separately, upstream `search-files` accepts a result-field list but Habitat
   does not expose that tool; enabling it needs explicit area, scope and
   allowlist review. [U2, U4; local tool lists]
5. **Account-specific timezone preference:** upstream's default-timezone flag
   could use a future explicit account setting, with validation and command
   construction tests. Leave the existing UTC default alone in this bump.
   Account-specific scope ceilings solve a multi-account-server use case;
   Habitat already pins the selected account and grant, so they do not justify
   an account-sharing redesign. [U2; local command construction]

## Sources

Upstream primary sources (registry metadata and GitHub API were fetched directly
when the web page reader could not open the npm/compare pages):

- **U1:** [npm registry package metadata](https://registry.npmjs.org/@softeria%2fms-365-mcp-server), including version manifests, publication times, dist-tags, integrity, signatures and tarball sizes.
- **U2:** [Complete source comparison, v0.191.0…v0.204.1](https://github.com/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.204.1), also inspected through the [compare API](https://api.github.com/repos/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.204.1).
- **U3:** [Upstream releases](https://github.com/Softeria/ms-365-mcp-server/releases), including [v0.204.1](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.204.1); the releases API supplied every intermediate note.
- **U4:** Candidate [Graph tool implementation](https://github.com/Softeria/ms-365-mcp-server/blob/v0.204.1/src/graph-tools.ts), [mail text handling](https://github.com/Softeria/ms-365-mcp-server/blob/v0.204.1/src/lib/mail-text.ts), [auth implementation](https://github.com/Softeria/ms-365-mcp-server/blob/v0.204.1/src/auth.ts), and [endpoint metadata](https://github.com/Softeria/ms-365-mcp-server/blob/v0.204.1/src/endpoints.json).
- **U5:** [Candidate registry attestations](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.204.1) and [registry signature keys](https://registry.npmjs.org/-/npm/v1/keys).

Product sources are the repository paths named in each section, inspected at the
baseline commit. These conclusions apply to the existing lock and product
surface, not to an unrestricted install that freshly resolves every dependency.

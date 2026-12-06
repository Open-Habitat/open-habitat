Verdict: safe-to-bump

# Microsoft 365 MCP runtime: 0.191.0 → 0.197.0

Assessed 2026-12-06 against product revision `7010a0120`. This is a mechanical
pin, npm-lock, scope-patch **version**, and test-expectation update; no product
permission, account-storage, or transport adaptation is required. Do not enable
the new optional settings or widen the tool allowlist as part of the bump.

## 1. Installability and upstream changes

### Compatibility

Both published manifests require Node `>=20`. The actual integrations and core
artifact locks pin **22.23.5**, which satisfies that requirement (the general
TESTING.md toolchain paragraph still names 22.23.2). The executable remains
`dist/index.js`; the adapter's imports of `dist/auth.js` and
`dist/token-cache-storage.js` remain available. No package files disappeared.
AuthManager's new account ceiling is unset by default, in which case its token
requests retain the server's existing scopes. The cache implementation is
byte-identical between the published packages. [S1, S2, S4;
`runtime/profiles/integrations/{artifact-lock.json,microsoft-native.mjs}`]

Release notes and the complete tag comparison give this progression:

| Release | Relevant change |
| --- | --- |
| 0.191.1–0.191.2 | Correct path substitution when one parameter name prefixes another, and correct the undeclared-path-parameter fallback. |
| 0.192.0 | Optional `If-Match` on file upload, upload-session creation and move/rename. Existing calls need not supply it. |
| 0.193.0 | Seven SharePoint/document-library read tools; list queries can request nonindexed-column filtering/ordering. Unsupported list query options are rejected. |
| 0.193.1 | Pin Graph generation inputs for reproducibility. |
| 0.193.2 | Do not report Outlook attachment upload success before completion. |
| 0.193.3 | MCP mail-app attachment review before sending and safer inventory pagination. |
| 0.193.4 | Correct local-account startup in trusted-proxy mode; an empty OAuth-token environment value now means unset. |
| 0.194.0 | Opt-in strict parameter checking. |
| 0.195.0 | `read-mail-text` can search/filter all folders when no folder or explicit message IDs are supplied. |
| 0.196.0 | Optional server default calendar timezone; per-call timezone wins, unset remains UTC. Blank/non-string values count as absent. |
| 0.196.1 | Clearer own/shared mailbox and calendar descriptions, date-offset guidance and filtered-tool instructions. |
| 0.197.0 | Optional per-account scope ceilings, including a wildcard fallback and stepping down a server scope to an allowed narrower scope. |

Sources: [S2, S3]. These are observable improvements, not a claim that every
upstream behavior is identical. In particular unsupported SharePoint-list
options are stricter, but Habitat does not expose those list tools. Its stdio
registration does not enable HTTP/trusted-proxy mode or MCP Apps, and does not
set strict parameters, a default timezone or account ceilings. Existing
`read-mail-text` calls remain valid. The selected Outlook presets and all
Habitat tool-area assignments passed the candidate test described below.
[`internal/daemon/integrations/microsoft_linux.go:microsoftMCPArgs`,
`microsoftMCPTools`; `internal/msmcp/areas.go`; S2]

### Dependencies, licensing and supply chain

- **No new production or optional dependency declarations.** A scratch copy of
  the product's lock, updated with `npm install --package-lock-only
  --ignore-scripts --no-audit --no-fund`, changed only the root dependency pin
  and the server's package record. Every transitive package record stayed
  identical, including the product's direct `@azure/msal-node` 7.2.3 pin.
  Upstream development-tool updates do not enter this production closure.
  [S1, S2; `runtime/profiles/integrations/package-lock.json`]
- **No license change found.** Both manifests declare MIT and the tarballs'
  LICENSE bytes match. Neither declares bundled dependencies. The unchanged
  resolved dependency records declare MIT, ISC, Apache-2.0, BSD-2-Clause,
  BSD-3-Clause, 0BSD, Python-2.0, or existing alternative-license expressions.
  Preserve their individual supplied license/notice files, not a blanket MIT
  notice. This is a dependency/license delta assessment, not legal clearance
  of every upstream term. [S1, S4; scratch lock comparison;
  `scripts/integrations-runtime-build.py:build`]
- Repository URL, maintainer list and publisher metadata are unchanged between
  the two registry versions. Candidate `gitHead` is
  `f52c15e6086e978aa9e1a204c47638b9bcaa2491`; the GitHub comparison reaches the
  account-ceiling implementation at that revision. No candidate deprecation
  is recorded, and registry `latest` was 0.197.0. [S1, S2]
- Published **2026-12-05 23:10:23.987 UTC**, approximately two hours before this
  inspection. It therefore has little field exposure; that is a limitation,
  not evidence of a regression or an invented waiting-period requirement.
  It was neither yanked nor superseded when checked. [S1]
- Both candidate registry signatures verified cryptographically against npm's
  published key. Downloaded old and candidate tarballs matched their registry
  SHA-512 integrity values. `npm audit signatures` on the scratch install
  passed: **190 packages with verified registry signatures, 17 with verified
  attestations**. The candidate's fetched SLSA v1 statement names its exact
  tarball SHA-512, the same source commit, and the repository's
  `.github/workflows/release.yml` on `refs/heads/main`. These are origin and
  integrity checks, not a source-security or vulnerability audit. [S1, S5, S6]
- The server has no install lifecycle script. The closure's only
  `hasInstallScript` record remains optional `keytar` 7.9.0, whose install
  command is `prebuild-install || npm run build`. Habitat runs npm with
  `--ignore-scripts` and sets `MS365_MCP_USE_KEYTAR=false`; the scratch install
  contained no `.node` binaries. npm reports prebuild-install's existing
  deprecation, not a new candidate dependency. [S1;
  `scripts/build-profile-runtime.sh`; `microsoft_linux.go:microsoftMCPCommand`;
  `microsoft_server_linux.go:microsoftAreaEntry`]

### Both archive targets

The server is architecture-neutral JavaScript/data. Its same npm tarball is
used for linux-amd64 and linux-arm64, with no new CPU/OS-qualified packages or
per-target downloads. Existing optional keytar source remains in the lock and
inventory even though its build/download script is disabled and it is not used.
Azure identity/key-vault optional dependencies also remain unchanged.
The two native Node downloads and all other native tools keep their existing
artifact-lock SHA-256s. [S1, S4; `scripts/integrations-runtime-build.py`]

| Package measure | 0.191.0 | 0.197.0 | Increase |
| --- | ---: | ---: | ---: |
| Downloaded `.tgz` bytes | 434,795 | 445,445 | 10,650 |
| Registry unpacked bytes | 2,318,698 | 2,377,833 | 59,135 |
| Registry file count | 108 | 110 | 2 |

The added modules are `dist/lib/account-allowed-scopes.js` and
`dist/lib/default-timezone.js`. These are **package sizes**, not measurements
of the final integrations archives: their compression and inventories must be
measured when rebuilt. Each target still needs its own native Linux build;
an amd64 scratch install does not qualify arm64 execution. [S1, S4;
`docs/operations.md`, “Build and verify runtime archives”]

## 2. Bump work and proof required

Change these together in the later implementation:

1. `runtime/profiles/integrations/package.json` and `package-lock.json`: raise
   only this pin and regenerate the lock with install scripts disabled.
2. `runtime/profiles/integrations/ms-365-mcp-server-scopes.json`: raise its
   exact version to 0.197.0. **Keep all 16 transformations.** Every `from`
   anchor still matches the candidate; the production patch function applied
   successfully to the scratch candidate after changing only that version.
   None of the carried scope corrections has been superseded. Leaving the
   old version fails the builder intentionally.
3. `scripts/test-integrations-runtime.py`: change the hard-coded expected
   server version. It is the relevant version expectation; no independent
   0.191.0 acceptance constant exists under `internal/host`.

Do **not** regenerate unrelated Node/native `artifact-lock.json` pins or their
SHA-256s, Rust Cargo/crate-license records, Go-tool third-party notices,
`runtime/core/browser-lock.json`, browser/web npm locks, or core accepted
version constants. This package changes none of those inputs. The build does
need a **new integrations archive**, freshly sealed file SHA-256/mode records,
component versions and license membership, `artifact.json`, and the enclosing
release manifest/archive digests. The npm lock's SHA-512 integrity is distinct
from these generated archive/file SHA-256s. The builder retains upstream
notices and license files automatically. [Local sources:
`scripts/{build-profile-runtime.sh,integrations-runtime-build.py,profile-runtime-build.py,test-integrations-runtime.py}`;
`internal/host/release_closure_linux.go`; `docs/operations.md`]

Focused verification for the actual bump:

- `python3 scripts/test-profile-runtime-build.py` for patch and builder rules.
- Build integrations natively for **both** targets with
  `scripts/build-profile-runtime.sh --target TARGET integrations NEW_OUTPUT`;
  run `scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME` for the
  sealed inventory, npm/Node closure and wrappers.
- Run the copied `microsoft-native.test.mjs` fixture under each built Node;
  run `TestMicrosoftMCPToolsPinnedServer` with `OH_TEST_MICROSOFT_RUNTIME`
  naming that built runtime. These cover cache/import/refresh identity,
  scoped tool visibility, preset and area stability, and file-write adapters.
- Run affected `./internal/daemon/integrations` and `./internal/msmcp` tests.
  `TestMicrosoftSingleGrantNativeRuntime` additionally needs the built runtime
  and pinned rclone (`OH_TEST_RCLONE`) for the complete synthetic single-grant
  path. Do not count an environment-variable skip as evidence.
- Run host `TestReleaseClosure`, `TestMergeIntegrationTools` and
  `TestIntegrationsClosure` coverage, and generate/verify the release manifest
  over the actual target archives as documented. A documentation report or
  scratch package install is not release-archive qualification. [TESTING.md]

### Checks performed in this research

Only this report is a repository change. In disposable scratch:

- Resolved the candidate against the existing lock and installed 190 packages
  with lifecycle scripts disabled; verified signatures/attestations as above.
- Verified both tarball integrity digests and the pinned amd64 Node 22.23.5
  artifact SHA-256; applied the production scope patch with only its version
  adjusted in memory.
- Ran `microsoft-native.test.mjs` with that pinned Node: all four groups passed
  (import/reload/rotation/refusal, reconnect key rotation, verification/CLI
  wire states, guest pinning and second-account refusal). An initial scratch
  attempt omitted the CLI fixture and failed with module-not-found; copying
  that existing fixture and rerunning completed successfully.
- `OH_TEST_MICROSOFT_RUNTIME=<scratch runtime> go test
  ./internal/daemon/integrations -run '^TestMicrosoftMCPToolsPinnedServer$'
  -count=1 -v`: **passed**, including synthetic file-write requests and all
  scope/preset/area checks, using candidate modules and pinned Node.
- `python3 scripts/test-profile-runtime-build.py`: **16 passed**.
- `python3 scripts/validate-project-view.py` and `git diff --check`: **passed**.

These do not constitute full archive builds, an arm64 execution test, native
rclone single-grant qualification, live Microsoft consent/Graph acceptance,
or mapped-UID installation evidence. No such result is claimed.

## 3. Product surfaces touched

- **Microsoft connection, reconnect and identity verification:**
  `runtime/profiles/integrations/microsoft-native{,-cli}.mjs` consume the
  server's native auth/cache implementation; the daemon's
  `internal/daemon/integrations/microsoft_linux.go` owns grants and registration.
- **Mail, calendar, contacts, mailbox administration, OneDrive/SharePoint and
  Teams agent tools:** the explicit allowlists in `microsoft_linux.go`,
  per-account registrations/bindings in `microsoft_server_linux.go`, and
  topic filtering/one-child routing in `internal/msmcp/` consume this server.
  Folder-wide mail search and optional conditional file writes reach already
  exposed tools without adding tool names.
- **Approval-sensitive actions:** `internal/msmcp/areas.go:Guarded` and
  `internal/daemon/microsoft-permission.mjs` remain the product authority for
  sends, deletions and sharing. Upstream mail-app review does not replace them.
- **Packaging/operator availability:** `scripts/integrations-runtime-build.py`
  and `internal/host/integrations_linux.go` ship and locate the native tool.
  No browser contract or UI schema changes are necessary for the pin itself.

## 4. Capabilities to consider separately

These are proposals, not additions to the bump:

1. **Expose document-library metadata.** The seven new tools are
   `get-drive-list`, `list-drive-list-columns`, `list-drive-list-items`,
   `get-drive-item-list-item`, `list-sharepoint-site-columns`,
   `list-sharepoint-site-content-types` and `list-sharepoint-list-content-types`.
   Supporting them requires deliberate entries in the product allowlist and
   files area, review of consented scope alternatives (including whether new
   patch entries are needed), and scoped listing/dispatch tests. [S2, S3]
2. **Make file updates conditional.** Existing tools now accept `If-Match`;
   a workflow can preserve a read ETag, send it on write, and handle 412 as a
   conflict rather than blindly retrying. Guidance and synthetic conflict
   tests would make this useful; no automatic retry or permission expansion
   belongs in the bump. [S2: file-write changes]
3. **Per-person calendar display timezone.** Choose the setting's authority
   before passing `--default-timezone` through daemon startup. Test explicit
   per-call overrides, invalid zones and calendar-window offsets; a server
   default changes returned times, not the queried interval. [S2, S3]
4. **Strict argument rejection.** Consider enabling `--strict-params` after
   testing existing agent calls and error presentation. It is intentionally
   opt-in, so this is a behavior choice rather than a pin requirement. [S2]
5. **Account-specific ceilings.** The new flag could support heterogeneous
   accounts in one upstream cache, but Habitat already binds an account's
   native configuration and allowed scopes through its daemon. Do not merge
   caches or weaken identity pinning to adopt it; that would be a separate
   architecture decision, not a useful mechanical bump addition. [S2;
   `internal/msmcp/areas.go`; `microsoft_server_linux.go`]

All-folder `read-mail-text` search already reaches the existing mail tool:
agent guidance can explain that it includes Sent, Drafts and Deleted and that
an explicit folder does not recurse into subfolders. No new permission or UI
is needed. MCP Apps attachment-review UI remains outside the current stdio
integration; adopting it would require a separately designed app-rendering and
approval boundary. [S2; `microsoft_linux.go:microsoftMCPArgs`]

## Sources

Primary upstream sources fetched on 2026-12-06; local paths above refer to
product revision `7010a0120`.

- **S1 — npm registry metadata:** https://registry.npmjs.org/@softeria%2fms-365-mcp-server
  (version records, publication times, dist-tags, manifests and integrity).
- **S2 — complete source comparison:** https://github.com/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.197.0
  (also inspected through the GitHub compare API, including auth, startup,
  graph tools, endpoints and dependency changes).
- **S3 — release notes:** https://github.com/Softeria/ms-365-mcp-server/releases
  and https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.197.0
  (intervening release bodies inspected through the releases API).
- **S4 — published artifacts:**
  https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.191.0.tgz
  and https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.197.0.tgz
  (downloaded, integrity-checked and compared, including manifests and LICENSE).
- **S5 — candidate attestations:** https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.197.0
- **S6 — npm signing keys:** https://registry.npmjs.org/-/npm/v1/keys

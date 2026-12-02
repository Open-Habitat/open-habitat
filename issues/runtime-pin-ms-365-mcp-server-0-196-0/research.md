Verdict: safe-to-bump

# Microsoft 365 runtime 0.191.0 → 0.196.0

Assessed 2026-12-02 against product commit `57b29028fd9ad9c8a7290ff1c4b8c0b702de9454`. This is a mechanical dependency update **including the existing scope-patch version and package-test expectation**, not permission to enable new tools or settings. The candidate passed the product's native adapter and pinned-server catalog tests in a disposable npm tree on native Linux arm64 with the locked Node 22.23.5. The integrations archives for both target architectures still require rebuilding and qualification. No product input was changed by this research.

## 1. Installability and upstream changes

### Compatibility

Both published manifests require Node `>=20`; integrations pins Node **22.23.5** for both targets. The runtime dependencies and optional dependency ranges are identical. A lock-only update starting from the product lock changed only the root dependency entry and the server's version, resolved tarball and integrity. All 189 other installed package entries remained identical, including the shared `@azure/msal-node` 7.2.3. Upstream's new `openapi-zod-client` development dependency and Vitest updates are build/test tooling, not additions to the shipped runtime graph. [U1, U2, P1]

No release in this interval declares a breaking change. This does not mean behavior is byte-for-byte unchanged:

| Release | Relevant change | Effect with current product configuration |
| --- | --- | --- |
| 0.191.1–0.191.2 | Fix substitution of overlapping/numbered path parameters and incorrectly recognized prefixes. | Corrects Graph request construction; no registration adaptation. |
| 0.192.0 | Optional `If-Match` for upload-file-content, create-upload-session and move-rename-onedrive-item. | Existing calls remain valid; supplying an ETag enables conflict refusal. |
| 0.193.0 | Seven document-library/list metadata readers; supported query options and nonindexed-query header for list-item reads. | New tools are outside the product's explicit allowlist. Rejecting unsupported skip/count/search on SharePoint list reads does not change the enabled product catalog. |
| 0.193.1 | Pin Graph generation inputs and generator tooling. | Improves upstream reproducibility; published generated client was also compared, not just source metadata. |
| 0.193.2 | Require Outlook attachment upload completion before reporting success. | A previously false-positive success can now fail; desirable correction on an already-enabled tool, not a new product contract. |
| 0.193.3 | Draft MCP App reviews attachments and rechecks before sending. | Upstream embedded app change; product uses its own guarded-call path, not this HTML as its send-confirmation UI. |
| 0.193.4 | Correct local-account startup/storage selection in trusted-proxy mode; empty OAuth-token environment variable counts as unset. | Product uses local MSAL over stdio with expected-account pinning, not trusted-proxy HTTP. Native adapter tests passed. |
| 0.194.0 | Opt-in strict parameter rejection. | Not enabled by the product; default remains permissive. |
| 0.195.0 | read-mail-text can search/filter all folders without folderId. | Existing tool gains optional input behavior; existing folder-scoped requests remain valid. |
| 0.196.0 | Optional default calendar timezone, validated at startup. Explicit per-call timezone wins. | No setting is added by the bump; unset continues UTC. Blank/non-string per-call timezone is now treated as absent. |

Sources: upstream release bodies and full 13-commit comparison, including `src/auth.ts`, `src/startup-pinning.ts`, `src/endpoints.json`, CLI/server/tool implementation changes; integrity-checked tarball comparison including `dist/generated/client.js`. Product argument/allowlist definitions are in `internal/daemon/integrations/microsoft_linux.go`. [U1–U4, P2]

### Licence and supply chain

- Both releases declare MIT and contain identical LICENSE bytes. The build configuration has `bundle: false`; no new opaque embedded dependency bundle was introduced. The installed dependency graph and its licence declarations did not change: MIT, ISC, Apache-2.0, BSD-2/3-Clause, 0BSD, Python-2.0 and existing alternative expressions. Preserve their actual licence files/declarations; the server's MIT licence is not a blanket relicensing of dependencies. No new crate graph is involved. [U1, U2, U5, P1, P3]
- npm still identifies the same maintainer set, repository and GitHub Actions trusted-publisher configuration for both versions. There is no observed publisher/repository handoff. No preinstall/install/postinstall lifecycle script exists in either server manifest. The only `hasInstallScript` package in the candidate lock is the already-present optional **keytar 7.9.0**. [U1, P1]
- Both npm tarballs matched their registry SHA-512 integrity values. Both versions advertise registry signatures and SLSA v1 provenance. Running `npm audit signatures` on the candidate installation successfully verified **190 package registry signatures and 17 attestations**. The candidate provenance names `.github/workflows/release.yml` in the same upstream repository, `refs/heads/main`, and source commit `a8e280d22b04347fbbb8456506ae48131a911e3b`; its subject SHA-512 matches the candidate tarball. These establish origin/integrity, not absence of malicious or defective code. [U1, U6; executed checks below]
- npm reports publication at **2026-12-01 10:07:27 UTC**, versus **2026-11-23 21:30:19 UTC** for 0.191.0. On this assessment date the candidate is about one day old, is the `latest` dist-tag, and has no deprecation marker. It was not yanked or superseded at inspection. Short release age remains a reason to run the focused checks, not evidence of a regression. [U1, U3]

**Existing audit debt, not introduced by this bump:** `npm audit --omit=dev` reports two high-severity package entries for one advisory, GHSA-xcx6-jx8p-x3h5: optional `@azure/identity` 4.14.0 carries nested `@azure/msal-node` 6.0.1. The server and adapter resolve the separate, patched 7.2.3 copy. The advisory affects the authorization-code flow and was fixed in 7.1.0; the optional identity package is dynamically loaded by upstream `dist/secrets.js` for Azure Key Vault. This research does not establish exploitability through that optional path, and must not be read as a clean vulnerability audit. The nested dependency exists unchanged in the old lock. Recommend separate dependency-closure review rather than silently running `npm audit fix` as part of this pin update. [U7, P1; executed audit]

### linux-amd64 and linux-arm64

The server tarball has no OS/CPU restriction or native binary; both targets consume the same JavaScript. Measured npm package size increases from **434,795 to 442,402 compressed bytes** (+7,607); registry unpacked size increases from **2,318,698 to 2,365,876 bytes** (+47,178), 108 → 109 files. This is not a measurement of the complete integrations archive. [U1; downloaded tarballs]

The existing optional keytar addon is native, but builders run `npm ci --ignore-scripts`, do not download its prebuilds or compile it, and product Microsoft commands set `MS365_MCP_USE_KEYTAR=false`. Do not enable lifecycle scripts to make keytar work. All dependency entries are unchanged and have no newly introduced target-specific downloads. Node and the profile's other native tools retain their existing per-target locks. Builds still need a native host of each target architecture. Native arm64 execution passed here; amd64 executable bytes were digest-checked but could not execute on the arm64 test host. No native amd64 acceptance or full archive-size result is claimed. [P1–P3, P5]

## 2. Bump work and proof required

Change only the relevant pins/expectations in the implementation task:

1. Raise `runtime/profiles/integrations/package.json` to 0.196.0 and regenerate its `package-lock.json` with `npm install --package-lock-only --ignore-scripts`, starting with the existing lock. Review the diff: the scratch experiment changed no transitive dependency entry. Keep the explicit MSAL 7.2.3 pin and the single shared MSAL instance used by adapter error classification. [P1, P4]
2. Raise `runtime/profiles/integrations/ms-365-mcp-server-scopes.json`'s version. **Carry all 16 scope rewrites forward**: each candidate endpoint still exactly matches its existing `from` precondition. Do not remove the patch or replace the `from` values indiscriminately. The actual `patch_ms365_scopes` function successfully applied with only its version updated in scratch. No other carried source patch targets this package. [P3]
3. Update the server version assertion in `scripts/test-integrations-runtime.py`. There is no separate hard-coded server version in the Go release verifier to raise: npm closure is checked against the shipped lock. The verifier's Node version, core package requirements, native integration tool versions and `CoreAgentTools` remain unchanged. [P4, P6]
4. **Do not regenerate unrelated inputs:** integrations/core `artifact-lock.json` SHA-256 pins bind Node/native binaries and are unchanged; Rust crate/licence records, native Go THIRD-PARTY-NOTICES, core npm lock, browser lock and web lock are unrelated. The integrations builder automatically regenerates npm licence membership, per-file/component digests, `artifact.json` and `integrations.tar.gz`; the release manifest must bind the new archive SHA-256 and receive a new independently approved manifest digest. Never reuse the old integrations archive. Unchanged core bytes can be reused only through the documented verified closure path. [P3–P6]

Focused implementation checks:

- `python3 scripts/test-profile-runtime-build.py`: exact scope-patch refusal, deterministic sealing and target selection.
- Build integrations with `scripts/build-profile-runtime.sh --target TARGET integrations OUTPUT` for each native target; run `python3 scripts/test-integrations-runtime.py OUTPUT CORE_RUNTIME`. This proves installed npm/native inventory, licence membership, hashes/modes, fixed interpreter and wrappers, not Microsoft consent.
- In a disposable candidate payload, run `bin/node microsoft-native.test.mjs` with its test fixture files as described in TESTING.md. This checks encrypted-cache import/reload, refresh rotation, tenant/account pinning, guest identity and failure handling against synthetic transport.
- With `OH_TEST_MICROSOFT_RUNTIME` pointing to that payload, run `go test -count=1 ./internal/daemon/integrations -run TestMicrosoftMCPToolsPinnedServer`; also run `TestMicrosoftSingleGrantNativeRuntime` with the locked rclone via `OH_TEST_RCLONE` for the full single-grant bridge.
- Run affected integration and `internal/msmcp` tests, plus host `TestIntegrationsClosure`/`TestReleaseClosure` tests and manifest verification over the built archives. Keep guarded sends/deletes/shares unchanged. Follow TESTING.md for opt-in runtime prerequisites and skipped-test reporting. [P4–P6]

## 3. Product features touched

- **Microsoft sign-in, reconnect, encrypted token storage, guest/account pinning and grant verification:** `runtime/profiles/integrations/microsoft-native.mjs`, `microsoft-native-cli.mjs`; `internal/daemon/integrations/microsoft_linux.go`, `microsoft_server_linux.go`. The adapter imports upstream AuthManager and cache-storage internals directly, which is why the native fixture matters.
- **Agent mail, calendar, contacts, files and Teams areas:** explicit tool allowlists and permission levels in `microsoft_linux.go`; namespace routing/guarded dispatch in `internal/msmcp/areas.go`, `mux_linux.go` and relay code. New upstream tools do not enter these areas automatically.
- **File writes/search and Outlook attachments:** the build-time endpoint scope patch, `testdata/microsoft-file-writes.mjs`, and the pinned-server test exercise the enabled Graph tools. Upstream upload completion and optional ETag changes land here.
- **Browser integration settings and consent questions:** `web/src/components/Integrations.tsx`, `MicrosoftLevels.tsx`, `web/src/app/microsoftOrganisations.ts`, and `internal/daemon/microsoft-permission.mjs` are adjacent user surfaces, not files that need changing for this bump.
- **Runtime distribution:** `scripts/integrations-runtime-build.py`, `scripts/build-profile-runtime.sh`, and `internal/host/integrations_linux.go` publish the adapter/server paths and closure. [P2–P6]

## 4. Optional capabilities — separate from the bump

1. **Conflict-aware file editing:** existing enabled tools now accept `If-Match`. A product improvement would teach `microsoftSearchSkill` to retain the read ETag, send it on replacement/move/session creation, and explain 412 as a conflict rather than retrying unconditionally. Add a synthetic stale-ETag/no-overwrite test. No broader Graph permissions are needed merely to use this optional header. [U2, P2]
2. **Document-library column and content-type discovery:** consider the seven new readers (`get-drive-list`, `list-drive-list-columns`, `list-drive-list-items`, `get-drive-item-list-item`, `list-sharepoint-site-columns`, `list-sharepoint-site-content-types`, `list-sharepoint-list-content-types`). Adoption requires explicit allowlist and files-area mapping, review of Sites.Read.All/Sites.Selected metadata against the product's broad read/write grants, any narrowly justified scope patch, and catalog/permission tests. Do not enable the whole upstream work preset. [U2, P2, P3]
3. **Per-person calendar timezone default:** add an explicitly owned timezone setting and propagate it to the shared Microsoft child, including restart/rebinding semantics and validation; test per-call override and absent-setting UTC. Do not impose a sitewide or inferred browser timezone during a dependency bump. [U2, U3, P2]
4. **Strict tool parameters:** deliberate opt-in could catch typos before Graph calls. First exercise existing model/tool schemas and body-field rescue behavior; enabling it changes accepted calls and therefore is not mechanical pin maintenance. [U2, P2]
5. **All-folder mail text search:** already reaches the product through its enabled read-mail-text tool and upstream schema. A separate guidance improvement can distinguish all-folder search/filter from folder-scoped listing; no new tool registration is necessary. MCP App attachment review would require a separately designed host app-rendering/approval integration, not replacing the current guarded-call boundary. [U2, P2]

## 5. Evidence and limits

Executed without modifying repository runtime inputs:

- Fetched both registry manifests/tarballs, upstream release records and full comparison; verified both tarball integrities and compared manifests, licence bytes and distributed files.
- Copied the existing npm inputs to disposable scratch; lock-only update and script-disabled install succeeded with 190 installed packages. Compared every lock entry; only the root/server records changed.
- `npm audit signatures`: passed, 190 signatures and 17 attestations. Inspected candidate provenance subject/source identity. `npm audit --omit=dev`: reported the unchanged optional-MSAL debt described above.
- All 16 scope-patch preconditions matched; production patch function applied to candidate endpoints in scratch.
- Native adapter fixture: passed on Node 22.23.5/linux-arm64, including refresh/reconnect/account refusal. Initial scratch setup lacked a test fixture file; rerun after copying it passed. An initial amd64 Node execution attempt was incompatible with the arm64 host; the final run used the digest-verified arm64 pin.
- `OH_TEST_MICROSOFT_RUNTIME=<scratch candidate> go test ./internal/daemon/integrations -run '^TestMicrosoftMCPToolsPinnedServer$' -count=1 -v`: passed, including file-write adapters, scope filtering, refused dispatch, exact Outlook catalog and area membership. The scratch layout was a patched npm tree plus pinned Node and wrapper, **not a sealed release archive**.
- `python3 scripts/test-profile-runtime-build.py`: 16 tests passed.
- Research artifact validation: `python3 scripts/validate-project-view.py` and `git diff --check` passed.

Not run: complete native archive builds, amd64 execution, full rclone single-grant fixture, real Graph calls, mapped-user/browser acceptance or full release gate. These limits do not reveal a required product adaptation; they remain implementation/release qualification work. Recommendation: take the narrow bump, preserve the current catalog/defaults, and keep the optional capability and dependency-audit proposals separate.

## Sources

Upstream sources retrieved 2026-12-02 (versioned unless explicitly a registry snapshot):

- **U1:** npm registry metadata, publication times, dependency manifests, signatures/provenance pointers and tarball sizes: `https://registry.npmjs.org/@softeria%2fms-365-mcp-server`; tarballs `https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.191.0.tgz` and `https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.196.0.tgz`.
- **U2:** complete upstream comparison: `https://github.com/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.196.0`; machine-readable patches/commit messages: `https://api.github.com/repos/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.196.0`.
- **U3:** release notes: `https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.196.0`; intermediate release bodies retrieved through `https://api.github.com/repos/Softeria/ms-365-mcp-server/releases?per_page=15`.
- **U4:** candidate source: `https://github.com/Softeria/ms-365-mcp-server/tree/v0.196.0/src`; distributed dist files in U1.
- **U5:** build bundling policy: `https://raw.githubusercontent.com/Softeria/ms-365-mcp-server/v0.196.0/tsup.config.ts`; LICENSE in both U1 archives.
- **U6:** candidate npm attestations: `https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.196.0`.
- **U7:** upstream MSAL advisory: `https://github.com/AzureAD/microsoft-authentication-library-for-js/security/advisories/GHSA-xcx6-jx8p-x3h5` (also published in GitHub's reviewed advisory database); candidate npm audit result.

Product sources at the assessed commit:

- **P1:** `runtime/profiles/integrations/{package.json,package-lock.json,artifact-lock.json}`; `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`.
- **P2:** `internal/daemon/integrations/{microsoft_linux.go,microsoft_server_linux.go,microsoft_search_linux_test.go}`, `internal/msmcp/areas.go`, `internal/msmcp/mux_linux.go`; adapter and permission files named above.
- **P3:** `runtime/profiles/integrations/ms-365-mcp-server-scopes.json`, `scripts/integrations-runtime-build.py`, `scripts/build-profile-runtime.sh`.
- **P4:** `scripts/test-integrations-runtime.py`, `scripts/test-profile-runtime-build.py`, `runtime/profiles/integrations/microsoft-native.test.mjs`.
- **P5:** `TESTING.md`, especially “Integration tools and Microsoft native single-grant qualification”; `docs/operations.md`, “Build and verify runtime archives”.
- **P6:** `internal/host/integrations_linux.go`, `internal/host/release_closure_linux.go`, `internal/host/release_closure_linux_test.go`.

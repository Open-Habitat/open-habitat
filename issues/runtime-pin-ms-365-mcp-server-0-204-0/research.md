Verdict: safe-to-bump

# Microsoft 365 runtime 0.191.0 → 0.204.0

Assessed on 2026-12-10 against product commit `2f4f83d95418d09377c3071d3e7ccfbebd79fc24`. This is permission for a focused integrations-runtime bump, **not release qualification**. Keep the existing tool allowlist, account isolation and scope patch. No product implementation or permission change was found necessary: the candidate passes the existing pinned-server surface/permission checks and native credential-adapter tests. Regenerate and qualify the actual archives before shipping.

## 1. Installability, changes and supply chain

### Runtime and dependency closure

Both versions require Node `>=20`; the actual integration and core artifact locks pin **22.23.5**, not the older version in TESTING.md's general setup paragraph. Candidate installation succeeds with scripts disabled. A scratch copy of the current integrations lock, updated with `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`, changed **only the root dependency specification and the ms-365 package record**. No transitive package was added, removed or upgraded. Direct and optional dependency specifications are identical between releases. The retained closure's strongest observed Node minimum is `>=22.0.0`, satisfied by 22.23.5. MSAL remains the single locked 7.2.4 copy required by the product adapter's `instanceof AuthError` checks. [S1, S2; `runtime/profiles/integrations/{package.json,package-lock.json,artifact-lock.json}`, `scripts/test-integrations-runtime.py`]

The main package remains MIT and its shipped LICENSE bytes are identical. Neither version declares bundled dependencies. The dependency lock retains the same package licences (MIT, ISC, Apache-2.0, BSD variants, 0BSD, Python-2.0 and the existing SPDX alternatives); no new licence obligation was observed. This conclusion covers the preserved product dependency closure, not every development dependency in upstream's repository. Upstream's development-tool security updates do not require refreshing product transitive dependencies. [S1–S3; scratch lock comparison]

### Observable changes, including compatibility caveats

Upstream labels these releases as fixes/features, not a major break. Nevertheless the following existing tool behavior changes are real:

- `read-mail-text` can search all folders without `folderId`; it adds `orderby`, `skiptoken` and pagination. A paginated result is now `{messages, more: true, '@odata.nextLink'}` rather than an array. Recipient lists default to ten entries each, with `toMore`/`ccMore`; `maxRecipients` raises the cap. Tools describe these shapes and how to obtain complete data.
- Reply/reply-all/forward draft creation returns a compact default field selection instead of the full quoted thread; explicit `select` is supported. A blank selection is omitted, while malformed nonblank selections still reach Graph's validation.
- Query parameters now use their generated Graph wire names. Unsupported `$` options are rejected with `invalid_query_parameter`, rather than silently dropped or accepted by the former fallback. `--strict-params` is a separate, optional tightening; do not turn it on as part of this bump.
- Drive upload/session/move tools gain optional `If-Match` for stale-write detection. Outlook attachment uploads must actually complete before reporting success. Path substitution fixes overlapping parameter names such as a message ID and reply ID.
- Optional default timezone and account-specific scope ceilings are added. With neither configured, the existing timezone/scopes remain the default. Empty `MS365_MCP_OAUTH_TOKEN` now means unset; trusted-proxy startup honors local account configuration.
- The upstream mail-draft app now reviews attachments before sending. This is upstream app behavior, not evidence that Habitat supplies an MCP-app UI.

Sources: the complete commit/file comparison [S3] and individual release notes [S4], plus the two integrity-checked npm distributions [S1, S2]. The comparison contains 11 new endpoint tools and no removed endpoint tool names. Generated schema changes are broader than these new tools; do not characterize this as byte-identical behavior.

**Why these changes do not currently require product adaptation:** `internal/msmcp/mux_linux.go` routes raw MCP responses; it does not deserialize mail arrays, recipients or draft body fields into a fixed product model. `internal/msmcp/client_linux.go` filters the upstream catalog by product area rather than rewriting these result schemas. Existing allowed tools expose their updated schemas/descriptions to the agent. The explicit `microsoftMCPTools` expression still excludes newly added endpoint names. The candidate passes `TestMicrosoftMCPToolsPinnedServer`, including the existing Outlook-preset comparison, grant-specific tool availability, dispatch refusal, requested-permission and area-membership checks. Account/token-store API compatibility is separately exercised below. This is a source-and-test-based compatibility conclusion, not a claim that arbitrary external callers relying on the former result shapes are unaffected. [`internal/daemon/integrations/{microsoft_linux.go,microsoft_search_linux_test.go}`, `internal/msmcp/{client_linux.go,mux_linux.go}`]

### Publication and trust evidence

At registry inspection on December 10, `latest` was **0.204.0**, published **2026-12-10T19:19:58.571Z** (roughly 1.5 hours old); 0.191.0 was published November 23. Neither version was marked deprecated. The candidate was neither yanked nor superseded in this snapshot. Its short release age supplies little field history, but no concrete regression or trust concern was found that warrants a hold. [S1, S2]

Repository URL, maintainer set and trusted-publisher configuration are unchanged between the two version records. Both carry npm registry signatures and SLSA v1 provenance. The candidate attestation binds the package SHA-512 to commit `7357235c6a5ddb730b1f1c1186b3d085133d61a5`, the same `gitHead` as registry metadata, built by GitHub Actions from the upstream repository's `.github/workflows/release.yml` on `main`. [S1, S2, S5]

Both downloaded tarballs matched their registry SHA-512 integrity values. `npm audit signatures` on the scratch candidate installation succeeded: **190 packages with verified registry signatures; 17 with verified attestations**. Those counts do not imply that every dependency has provenance. Signature/provenance validation is not a vulnerability scan or a review of every dependency's implementation. [S1, S2, S5; executed verification]

Neither main package version has install/preinstall/postinstall lifecycle hooks. The unchanged optional `keytar@7.9.0` is the lock's install-script-bearing package; builds already disable scripts and the Microsoft launch environment disables keytar. There is no newly introduced native dependency or postinstall download. [S1, S2; `scripts/build-profile-runtime.sh`, `internal/daemon/integrations/microsoft_linux.go`]

### linux-amd64 and linux-arm64

The npm distribution is architecture-neutral JavaScript/data, with no `.node` files and no `os`/`cpu` restriction. Both targets use the same tarball. The existing optional keytar native integration remains disabled; this bump does not enable its build/download hook. Node and the profile's other native tools still come from their existing per-target locks. [S1, S2; `scripts/integrations-runtime-build.py`, `runtime/profiles/integrations/artifact-lock.json`]

| Package measure | 0.191.0 | 0.204.0 | Increase |
| --- | ---: | ---: | ---: |
| Downloaded npm tarball bytes | 434,795 | 450,877 | 16,082 |
| Registry unpacked bytes | 2,318,698 | 2,413,801 | 95,103 |
| Registry file count | 108 | 110 | 2 |

These are package sizes, **not** predictions of either final integrations archive's compressed size. The unchanged dependency graph means no additional architecture-specific dependency download attributable to this bump. Native installation and tests were exercised on amd64; arm64 execution and both complete sealed archive builds remain to be qualified on their respective native builders. [S1, S2; downloaded-tarball measurement; `docs/operations.md`, “Build and verify runtime archives”]

## 2. Bump work and focused acceptance

The implementation should be limited to:

1. Raise `runtime/profiles/integrations/package.json` to 0.204.0 and regenerate its `package-lock.json` with scripts disabled, preserving unrelated pins. The scratch experiment establishes that no transitive update is needed.
2. Raise the version in `runtime/profiles/integrations/ms-365-mcp-server-scopes.json`. **Retain all 16 scope rewrites.** Every candidate endpoint still exactly matches the existing `from` metadata, and the actual `patch_ms365_scopes` function successfully applied after changing only the scratch spec's version. Upstream has not made this patch redundant. Failing to update the patch version deliberately fails the build.
3. Update the exact package-version expectation in `scripts/test-integrations-runtime.py`. There is no ms-365-specific version constant in the host closure verifier; its npm component versions are checked against the archive's lock. The Node acceptance constants and MSAL expectation remain unchanged.
4. Build fresh integrations archives and regenerate their `artifact.json` component/file hashes, licence-file inventory, archive SHA-256 and release-manifest identity. The builder retains the npm package's LICENSE and dependency notices. Do not copy the old artifact metadata alongside new bytes.

No change is required to either checked-in **artifact-lock.json's SHA-256 pins**: those identify unchanged Node/native-tool downloads, not this npm package. Its integrity lives in the npm lock. Do not regenerate Rust crate/licence records, Go-tool notices, core/npm locks, `runtime/core/browser-lock.json`, the browser-profile lock, web lock, or unrelated version constants for this bump. No new hand-authored THIRD-PARTY-NOTICES text is indicated by the unchanged licence/dependency closure. Reuse unchanged core bytes only through the documented verified runtime-cache/release-manifest process. [`scripts/{integrations-runtime-build.py,build-profile-runtime.sh,test-integrations-runtime.py}`, `internal/host/release_closure_linux.go`, `runtime/core/AGENTS.md`, `docs/operations.md`]

Focused checks for the bump:

- `python3 scripts/test-profile-runtime-build.py`: target selection, lock invariants and fail-closed scope patch.
- `node --test microsoft-native.test.mjs` in a disposable copy of the integration inputs with the candidate installed, using pinned Node: native cache import/reload, account pinning, refresh and refusal behavior.
- `OH_TEST_MICROSOFT_RUNTIME=<candidate-runtime> go test ./internal/daemon/integrations -run '^TestMicrosoftMCPToolsPinnedServer$' -count=1`: the real upstream server's product-visible surface, scopes, read/write refusals and synthetic write requests, without tenant credentials.
- Run the affected integrations and `internal/msmcp` package tests through the focused Go runner; use the native single-grant fixture with its sealed runtime/rclone prerequisites for release acceptance rather than counting a skipped case as proof.
- On **each native architecture**, `scripts/build-profile-runtime.sh --target <target> integrations <fresh-output>`; then `python3 scripts/test-integrations-runtime.py <output> <matching-core-runtime>` and the release manifest/closure verifier.
- `go test ./internal/host -run TestReleaseClosure`, then the documented manifest/verify flow: this proves sealed file/component/licence and npm-lock consistency, not live Microsoft service behavior.

The runtime builders ignore npm lifecycle scripts and require native target hosts for core/integrations. These checks do not prove Graph tenancy/consent behavior, distinct-UID isolation or live installation acceptance. [`TESTING.md`; `docs/operations.md`, runtime build section]

## 3. Product features touched

- **Microsoft account connection, renewal and encrypted native caches:** `runtime/profiles/integrations/microsoft-native.mjs` imports upstream `AuthManager`, `resolveAuthScopes`, `DefaultTokenCacheStorage`, `wrapCache` and `unwrapCache` directly. `internal/daemon/integrations/microsoft_linux.go` and `microsoft_tenant_linux.go` construct per-account server arguments and repair registrations; the candidate's auth changes therefore deserve real adapter tests, not just `--version`.
- **Agent mail, calendar and contacts:** explicit Outlook tool names in `microsoft_linux.go`; per-area registrations/binding in `microsoft_server_linux.go`; routing and schemas through `internal/msmcp/{areas.go,client_linux.go,mux_linux.go}`. Mail pagination/draft shaping reaches the agent here.
- **OneDrive/SharePoint file reads and writes, Teams reads/sends and search:** the file/Teams tool lists in `microsoft_linux.go`, the carried endpoint scope patch, `microsoft_search_linux_test.go` and `testdata/microsoft-file-writes.mjs`. Optional If-Match and path/query fixes affect their upstream request construction. File discovery/sync code in `microsoft_files_linux.go` remains a separate direct-Graph/rclone path; this bump does not replace rclone.
- **Approval and secret-holder execution:** `internal/msmcp/approval.go` and the MCP relay/multiplexer retain existing tool-name/argument approval boundaries. New upstream tools must not bypass those boundaries simply because they appear in the upstream catalog.

These code paths are the product sources for the scope of impact; no browser-contract or frontend schema change was found necessary.

## 4. New capabilities — proposals, not bump contents

| Upstream capability | What Habitat would need |
| --- | --- |
| SharePoint document-library list metadata, columns/items and content types (seven new reads in 0.193.0); site-page listing/detail (two in 0.204.0) | Deliberately extend the file-tool allowlist and `msmcp.Areas`, review each endpoint's Graph scope alternatives against actual grants, extend the scope patch only where necessary, and prove read-only catalog/dispatch behavior. Keep the new names excluded in the mechanical bump. |
| Another user's non-default calendars: `list-shared-calendars`, `get-shared-specific-calendar-view` | A shared-calendar product decision: delegated consent/grant support, calendar area/tool admission, account-target behavior and tests. Do not infer this access from an own-calendar connection. |
| Projected file search (`search-files.fields`) | `search-files` is not currently allowed (Habitat uses `search-query` and other named reads). Review its permission/body semantics, add it to the correct area and test before offering it. |
| Server-wide default timezone | Choose a source of timezone preference and propagate validated IANA/UTC configuration into every Microsoft binding; test override and invalid-setting behavior. Leave UTC defaults unchanged in this bump. |
| Per-account scope ceilings | No immediate need: Habitat already isolates caches/process bindings per account and passes grant-specific `--allowed-scopes`. Do not merge accounts into one server merely to use this option. |
| Existing tool improvements: mail pagination/recipient caps/select, upload If-Match, stricter parameter mode | Updated schemas already expose optional parameters on admitted tools. A future focused recipe/test can teach complete-recipient/paged-mail handling and conditional writes. Enabling strict mode or enforcing If-Match is a separate behavior decision, not a pin edit. |

Sources: [S3, S4] for capabilities; `internal/daemon/integrations/microsoft_linux.go`, `internal/msmcp/areas.go` and the carried scope spec for admission requirements.

## 5. Evidence and limits

Executed using disposable scratch inputs; no pin, lock or implementation file in the repository was edited:

- Registry metadata, release notes and the complete 0.191.0→0.204.0 GitHub comparison inspected; both published npm tarballs integrity-checked.
- Scratch lock regeneration and `npm ci --ignore-scripts` passed; only the main package/root records changed. `npm audit signatures` passed (190 signatures, 17 attestations).
- All 16 scope-patch preconditions matched candidate bytes; the production patch function applied successfully with its version advanced in scratch only.
- `microsoft-native.test.mjs` passed under **digest-verified Node 22.23.5**, including reload/rotation and account-mismatch refusal. An initial scratch run lacked its `synthetic-entra.mjs` fixture; after copying that repository fixture, the test passed (also under ambient Node 22.23.2). The missing-fixture attempt is not evidence against upstream.
- `TestMicrosoftMCPToolsPinnedServer` passed against that patched candidate and pinned Node on amd64. This is synthetic API/protocol evidence, not a complete sealed integrations archive or live Graph test.
- `python3 scripts/test-profile-runtime-build.py` passed all 16 tests on the unchanged product inputs. `python3 scripts/validate-project-view.py` and `git diff --check` passed for this report.
- Complete archive builds, arm64 execution, the full gate, real-provider behavior and vulnerability scanning were **not run** in this research.

The safe-to-bump conclusion depends on preserving the dependency closure, patch and allowlist described above. Taking new tools, switching account architecture, or changing timezone/strictness defaults requires separate work.

## Upstream source index

- **S1:** [npm registry package metadata, versions and timestamps](https://registry.npmjs.org/@softeria/ms-365-mcp-server), including the exact version records for [0.191.0](https://registry.npmjs.org/@softeria/ms-365-mcp-server/0.191.0) and [0.204.0](https://registry.npmjs.org/@softeria/ms-365-mcp-server/0.204.0).
- **S2:** Published npm distributions: [0.191.0 tarball](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.191.0.tgz), [0.204.0 tarball](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.204.0.tgz). Examined package metadata, LICENSE and shipped `dist` implementation/endpoints.
- **S3:** [Exact upstream commit comparison](https://github.com/Softeria/ms-365-mcp-server/compare/7af5a157e3dee57d21850b56bfbb334b08c0f950...7357235c6a5ddb730b1f1c1186b3d085133d61a5), obtained through the GitHub compare API, including auth/startup, graph tools, generated query metadata and endpoint changes.
- **S4:** [Upstream releases](https://github.com/Softeria/ms-365-mcp-server/releases), including [v0.204.0](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.204.0); release bodies were fetched through the GitHub releases API.
- **S5:** [Candidate npm attestations](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.204.0), [npm registry verification keys](https://registry.npmjs.org/-/npm/v1/keys), and the provenance's [upstream build invocation](https://github.com/Softeria/ms-365-mcp-server/actions/runs/48625980577/attempts/1).

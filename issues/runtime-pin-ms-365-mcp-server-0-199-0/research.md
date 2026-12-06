Verdict: safe-to-bump

# Microsoft 365 MCP runtime: 0.191.0 → 0.199.0

Assessed on 2026-12-06 against repository commit `1613a0bd8cadf1061596e92fb80e10b1b2c6bd60`. This is permission for a narrow runtime update, not for enabling additional Microsoft capabilities. The existing scope patch needs its version guard advanced; all 16 patch preconditions still match. No application behavior adaptation was found necessary, and the candidate passed the product's native-auth and pinned-server compatibility checks in disposable scratch.

## 1. Installability and upstream changes

### Identity, requirements and release age

The npm registry reported `latest: 0.199.0`, without a deprecation marker. It was published **2026-12-06 at 20:17:10 UTC**; the metadata observation at 20:31 UTC was only about 15 minutes after publication. The GitHub release was published at 20:14:34 UTC. It is therefore a very fresh release, not evidence of long production exposure. Registry metadata and the release API agree on source commit `c2c954d0be758ba6b112b4223c84e1510c5057ae`. The older release's commit is `7af5a157e3dee57d21850b56bfbb334b08c0f950`. [U1–U4]

Both packages require Node `>=20`, remain ESM, and retain `dist/index.js` as the executable. The actual integration and core artifact locks pin **Node 22.23.5**, which satisfies the package and every Node engine constraint in the preserved dependency lock. Do not copy the older Node version mentioned in general testing prose. No Python, Rust, browser or additional OS requirement is introduced by this package update. [U1, U2; `runtime/{core,profiles/integrations}/artifact-lock.json`]

### Changes relevant to compatibility

The upstream comparison contains 17 commits. No breaking release annotation or removal of the product's imported auth/cache exports was found. The meaningful changes are: [U3, U4]

- 0.191.1–0.191.2 fix overlapping path-parameter names and prevent consuming a body/query parameter merely because it resembles a path parameter.
- 0.192.0 adds optional `If-Match` support to drive-item writes.
- 0.193.0 adds document-library/list reads and SharePoint query handling.
- 0.193.1 pins Graph generation inputs; 0.193.2 stops reporting successful Outlook attachment upload before completion; 0.193.3 improves attachment review in upstream's optional mail app.
- 0.193.4 fixes trusted-proxy local-account startup. An empty `MS365_MCP_OAUTH_TOKEN` now means no externally supplied token, rather than entering OAuth-token mode.
- 0.194.0 adds opt-in strict parameter rejection; it remains off by default.
- 0.195.0 and 0.198.0 extend `read-mail-text` to mailbox-wide search/filter, ordering and continuation. Existing message-ID and folder calls remain accepted. Search cannot be combined with ordering; a continuation retains the original query context.
- 0.196.0 adds an optional default time zone; without configuration, UTC remains the default. 0.196.1 clarifies own/shared tools and date-window descriptions.
- 0.197.0 adds optional per-account scope ceilings. Without that option the existing server scope behavior remains. The four-argument `AuthManager` constructor used by Habitat is unchanged; `getTokenForAccount` gains an optional scope-groups argument.
- 0.199.0 adds two read tools for another user's non-default calendars.

Habitat starts the server with an exact enabled-tool regex, not every upstream tool. The new SharePoint and shared-calendar names therefore remain excluded. Existing tool schemas can gain optional parameters and descriptions without changing the product wire contract. The scope patch's `from` values match all 16 candidate endpoints exactly, so no scope-policy redesign is needed. Sources: `internal/daemon/integrations/microsoft_linux.go` (`microsoftMCPTools`, `microsoftMCPArgs`), `internal/msmcp/areas.go`, `scripts/integrations-runtime-build.py`, and candidate `dist/{auth.js,endpoints.json}`. [U3, U5]

### Licence and dependency closure

MIT remains the top-level licence, and the two tarballs' `LICENSE` bytes are identical. Required and optional dependency declarations are identical. The source development changes add pinned `openapi-zod-client` and update Vitest tooling; they are not installed as production dependencies. No vendored `node_modules` or new bundled dependency declaration was found in the candidate tarball. [U1, U2, U5]

Starting from Habitat's existing integrations lock, changing only this direct version and running `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` changed only the root dependency reference and this package's lock entry. **No transitive version, integrity or licence record changed.** The preserved closure declares MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, Python-2.0 and the existing alternative expressions `(MIT OR WTFPL)` and `(BSD-2-Clause OR MIT OR Apache-2.0)`. This is a differential licence finding, not a new legal assessment of the entire runtime. Sources: both package metadata records and the existing/candidate scratch `package-lock.json` comparison.

### Supply chain

- Both releases name the same maintainer set, repository and GitHub Actions trusted-publisher identity. No transfer or new registry owner is indicated by these two metadata snapshots; they do not prove the absence of an intermediate account event. [U1, U2]
- Both expose npm registry signatures and SLSA v1 provenance. `npm audit signatures` on the scratch candidate installation succeeded: **190 packages with verified registry signatures; 17 with verified attestations**. This verifies the available attestations, not provenance for every dependency. [U1, U2, U6]
- The candidate attestation's subject SHA-512 equals the downloaded tarball; its workflow is `.github/workflows/release.yml` in the same repository, at `refs/heads/main`, with resolved commit `c2c954d0be758ba6b112b4223c84e1510c5057ae`. Both downloaded tarballs independently matched their registry SHA-512 integrity values. [U6]
- Candidate integrity: `sha512-uxfaa0GqI5h+ADnlNjI7ngEDjFzteY+t3bTlSNz97aCv2zaLjEjjWDJIFOWxTbOJcmJYTze/axqarub0AiP9xg==`. [U1]
- Neither top-level version has install/preinstall/postinstall scripts. The unchanged optional `keytar@7.9.0` has an install script, but the product builder uses `npm ci --ignore-scripts`. No new installation-time download or executable is added. [U1, U2; `scripts/build-profile-runtime.sh`]

**Existing audit caveat:** `npm audit --omit=dev --json` is not clean: it reports two high-severity entries for the unchanged optional `@azure/identity@4.14.0` branch and its nested `@azure/msal-node@6.0.1`, representing GHSA-xcx6-jx8p-x3h5. The top-level MSAL used by the native adapter is already **7.2.3**, outside the affected range. The upstream advisory describes authorization-code origin validation, fixed in 7.1.0; its own severity is moderate while npm's database reports high. The optional identity package is dynamically loaded by upstream's Key Vault secrets provider. This update neither introduces nor fixes that existing dependency finding, and this research does not establish an exploitable Habitat path. Assess/remediate that dependency separately rather than silently expanding this bump. [U7; candidate `dist/secrets.js`; `runtime/profiles/integrations/microsoft-native.mjs`; both locks]

### linux-amd64 and linux-arm64

The server uses the same architecture-neutral npm tarball on both targets. Compressed bytes increase **434,795 → 446,303** (+11,508); registry unpacked bytes increase **2,318,698 → 2,386,144** (+67,446), and file count **108 → 110**. This is package size, not a measured final archive size. [U1, U2; downloaded tarballs]

The dependency lock has no new CPU/OS selection or native dependency. Existing optional keytar remains present as source with its installation script suppressed; the scratch npm tree contained no `.node` binaries. Habitat disables keytar for its Microsoft commands and uses the native encrypted file cache. Node remains the existing per-target x64/arm64 artifact with unchanged SHA-256s. No candidate-specific per-target download is needed. Both target integration archives must nevertheless be rebuilt on their native architecture and verified; no arm64 execution or complete integration archive build was performed here. Sources: `scripts/{build-profile-runtime.sh,integrations-runtime-build.py}`, `runtime/profiles/integrations/artifact-lock.json`, `internal/daemon/integrations/microsoft_linux.go`.

## 2. Narrow bump scope and checks

Change these four tracked inputs in the implementation task:

1. `runtime/profiles/integrations/package.json`: exact server pin to 0.199.0.
2. Adjacent `package-lock.json`: regenerate from the existing lock with scripts disabled; expect only this package and the root reference to change, as demonstrated in scratch.
3. `runtime/profiles/integrations/ms-365-mcp-server-scopes.json`: advance `version` to 0.199.0, keeping all 16 reviewed transformations. The builder intentionally rejects any other package version. Do not remove the patch: upstream still uses the narrow scope metadata it corrects.
4. `scripts/test-integrations-runtime.py`: advance its explicit server-version assertion from 0.191.0 to 0.199.0.

No ms-365 version constant exists in the host closure verifier that needs raising. Node acceptance in `internal/host/release_closure_linux.go` stays 22.23.5. **Do not regenerate unrelated** non-npm `artifact-lock.json` SHA-256 pins, Go third-party notices, Rust crate/licence records, core npm lock, browser lock or web lock. The integration builder generates new package/file/licence inventories, `artifact.json`, and archive digest from the changed npm bytes; the release manifest must then record the new archive. Retain the package's licence and existing dependency notices through the normal builder, not by assigning MIT to the whole bundle. Sources: `scripts/integrations-runtime-build.py`, `scripts/test-integrations-runtime.py`, `internal/host/{release_closure_linux.go,integrations_linux.go}`, `docs/operations.md` “Build and verify runtime archives”.

### Evidence actually obtained

All candidate installation and patching was outside the repository; the tracked pin remains unchanged.

- `npm ci --ignore-scripts --no-audit --no-fund` from the minimally regenerated scratch lock: passed.
- Tarball SRI checks, available signature/provenance verification, dependency/licence diff and all 16 scope-patch preconditions: passed.
- Native fixture `microsoft-native.test.mjs` against the candidate and checksum-verified **Node 22.23.5**: passed, including import, cache reload, refresh/rotation, reconnect and refusal behavior. An initial scratch run lacked the CLI fixture; after copying it, both the ordinary-Node run and pinned-Node rerun passed.
- `OH_TEST_MICROSOFT_RUNTIME=<scratch runtime> ./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations`: passed (74.345 seconds for the Go package). The scratch runtime used candidate npm bytes, the unchanged scope transformations with the updated version guard, and pinned Node. This opts in `TestMicrosoftMCPToolsPinnedServer`, covering tool presets, area coverage, permission ceilings, file-write adapters and unavailable-tool refusal. It is not a sealed-archive test.
- `python3 scripts/test-profile-runtime-build.py`: passed against unchanged repository builder code.
- `python3 scripts/validate-project-view.py` and `git diff --check`: passed for this report-only change.
- Vulnerability audit: exit 1 for the existing optional dependency advisory described above, not a clean result.

For the implementation, repeat the native/pinned-server checks on the actual built candidate payload, then run `scripts/test-integrations-runtime.py` with the core runtime, host `TestReleaseClosure`/`TestIntegrationsClosure`/`TestMergeIntegrationTools`, and manifest closure verification for **both** target archives. Follow `TESTING.md` for the focused runner and built-runtime setup. Native single-grant qualification with rclone, mapped-UID isolation, live Microsoft consent and full archive size remain unverified here; none is implied by the scratch passes.

## 3. Product features touched

- Microsoft sign-in import, reconnect, encrypted token-cache reload and refresh: `runtime/profiles/integrations/microsoft-native{,-cli}.mjs`; `internal/daemon/integrations/microsoft_linux.go`.
- Account-specific registration and expected-account/cache-path binding: `internal/daemon/integrations/microsoft_server_linux.go`.
- Mail reading/drafting/attachment upload, calendar operations, contacts, OneDrive/SharePoint file operations and Teams: the exact enabled sets in `microsoft_linux.go`, area routing/guarded operations in `internal/msmcp/{areas.go,client_linux.go,mux_linux.go}`, and the scope transformations above. A shared server package update reaches these existing tools even where the upstream diff concerns only one area.
- Distribution and installation closure, not UI schema: `scripts/{build-profile-runtime.sh,integrations-runtime-build.py,test-integrations-runtime.py}` and `internal/host/{integrations_linux.go,release_closure_linux.go}`.

These are existing product paths; no new browser control or contract field is required for the narrow bump.

## 4. Capability proposals — not part of this bump

| Upstream capability | What Habitat would need |
| --- | --- |
| `list-shared-calendars` and `get-shared-specific-calendar-view` (0.199.0) | Deliberately admit the tools in `microsoft_linux.go` and the calendar area; decide the shared-calendar consent model (`Calendars.Read.Shared`), then qualify consent, read levels and account isolation. Existing own-calendar permissions are not a substitute. |
| Seven document-library/SharePoint list reads (0.193.0): content types, site columns, drive list/columns/items and drive-item list-item | Choose the useful subset, extend the exact tool list and files area, review scope alternatives against the product's broad read/write grants, and test discovery/query/pagination and level exclusions. Do not enable the entire work preset. |
| `--default-timezone` (0.196.0) | Choose where the person's IANA zone comes from; pass it through controlled server configuration and refresh bindings when it changes. Test explicit-call override and DST/date-window behavior. Leave UTC unchanged in this bump. |
| `--strict-params` (0.194.0) | Evaluate actual agent argument shapes and the product's file-write adapters before opting in; test rejected unknown fields and diagnostics. Do not enable it as a hidden behavior change. |
| `--account-allowed-scopes` (0.197.0) | Only reconsider if sharing one upstream process across heterogeneous account scope sets is independently justified. Existing per-account binding and server-wide allowed scopes already serve Habitat; this feature is not a reason to weaken isolation. |
| Mailbox-wide `read-mail-text`, ordering/continuation; optional `If-Match` writes | Already available through existing enabled tools after the bump. A separate quality task could teach/query-test pagination and optimistic-concurrency retries; no new permission or UI is inherently necessary. |
| Upstream MCP Apps attachment review | Requires an explicit MCP Apps rendering/security design and proof that sends still pass Habitat's guarded-call boundary. It is not automatically exposed by updating this package. |

Sources: [U3–U5], plus the exact tool allowlists, area map and registration paths above. These proposals are not issue filings or scheduling decisions.

## Sources

- **U1:** [npm candidate metadata](https://registry.npmjs.org/@softeria%2fms-365-mcp-server/0.199.0), and [package registry history/dist-tags](https://registry.npmjs.org/@softeria%2fms-365-mcp-server).
- **U2:** [npm baseline metadata](https://registry.npmjs.org/@softeria%2fms-365-mcp-server/0.191.0).
- **U3:** [upstream comparison, v0.191.0…v0.199.0](https://github.com/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.199.0), including the source patches and tests; inspected through GitHub's compare API.
- **U4:** [upstream releases](https://github.com/Softeria/ms-365-mcp-server/releases) and [candidate release](https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.199.0); inspected through the release API because the cached releases index initially lagged behind npm.
- **U5:** [candidate published tarball](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.199.0.tgz) and [baseline tarball](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.191.0.tgz): package metadata, licence, compiled auth/cache modules, endpoint definitions and README.
- **U6:** [candidate npm attestations](https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.199.0) and [registry signature keys](https://registry.npmjs.org/-/npm/v1/keys).
- **U7:** [MSAL maintainer advisory](https://github.com/AzureAD/microsoft-authentication-library-for-js/security/advisories/GHSA-xcx6-jx8p-x3h5); npm audit result compared with the unchanged nested dependency in both locks.

Repository paths in this report refer to the baseline commit named above. No runtime input, lock or product code was changed by this research.

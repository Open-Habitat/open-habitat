Verdict: safe-to-bump

# Microsoft 365 MCP runtime: 0.191.0 → 0.200.0

Checked on 2026-12-06 UTC against product commit `b434684fb6429d7924e0260d0bef69785dd0ced9`. This is a mechanical runtime update **including the existing scope-patch version and packaging-test expectation**, not permission to enable additional tools or flags. The existing native authentication and pinned-server tests pass with the candidate and the product's pinned Node. No product adaptation was identified. Full sealed archives and native arm64 execution remain bump/release checks, not results of this research.

## 1. Installability, compatibility and supply chain

### Release and runtime requirements

The npm registry's `latest` was **0.200.0**, published **2026-12-06 22:50:39.879 UTC**; it was approximately 45 minutes old during inspection. It was neither deprecated nor superseded in the fetched metadata. The baseline was published November 23. This very short observation period limits field confidence; there is no evidence here of a regression or reason to impose an arbitrary waiting period. Recheck the dist-tag before implementation. [S1, S2]

Both packages declare Node `>=20`, ESM and the same executable entry point. The integrations artifact lock actually pins **Node 22.23.5** for both targets; do not infer its version from TESTING.md's general development PATH instructions. A scratch installation of the candidate succeeded with install scripts disabled. The candidate then passed the native adapter and pinned-server tests on the digest-verified linux-x64 Node 22.23.5 archive. [S1, S3; `runtime/profiles/integrations/artifact-lock.json`]

No release note declares a breaking change, but this is not a claim that outputs are unchanged:

- `read-mail-text` can now search/filter across folders without `folderId`, accepts `orderby` and `skiptoken`, and returns an object containing `messages`, `more` and `@odata.nextLink` when another page exists, rather than always an array.
- Reply, reply-all and forward draft creation now returns a compact default projection, excluding the full quoted body; explicit `select` can request other fields. This covers the shared-mail variants too, which the product does not enable.
- Attachment upload only reports success after Outlook reports completion. Path placeholder matching and body-field fallback are corrected.
- Default timezone, strict-parameter rejection and account-specific scope ceilings are opt-in. Strict parameters remain off; absent a timezone setting the prior UTC behavior remains. Trusted-proxy startup changes do not affect the product's local stdio server. An empty OAuth-token environment variable now counts as unset.

These are agent-visible upstream changes, not a required Habitat result-parser migration: the product forwards MCP results through `internal/msmcp/mux_linux.go` and `client_linux.go`, and supplies tool descriptions rather than parsing those mail payloads. Its generated Microsoft guidance does not promise the old response shape. Authentication constructor/cache imports used by `microsoft-native.mjs` remain compatible. The mail/calendar/contacts preset expression is byte-identical between published versions; the existing explicit tool allowlist does not widen. [S3, S4; `internal/daemon/integrations/microsoft_linux.go`, `internal/msmcp/areas.go`]

### Dependencies, licensing and publisher evidence

Registry manifests have identical production and optional dependency specifications: 14 direct dependencies and three optional dependencies. In a scratch copy of the product manifests, `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` changed only the root dependency pin and the server's package record. **All 189 other package records remained identical.** Upstream's larger lock diff includes development tooling updates and the newly pinned `openapi-zod-client` generator; that dev graph is not installed from the consumer dependency. [S1, S3; product `runtime/profiles/integrations/package-lock.json`]

The server remains MIT and its shipped LICENSE is byte-identical. There are no bundled npm dependency records or embedded `node_modules` in these package tarballs. The preserved 190-package consumer closure declares MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, Python-2.0, 0BSD and the existing dual/multiple-license expressions `(MIT OR WTFPL)` and `(BSD-2-Clause OR MIT OR Apache-2.0)`. No newly introduced dependency or licence change was found. This is a comparison of supplied declarations/texts, not a blanket relicensing of the archive. Keep every dependency's notices through the existing builder. [S1, S3; scratch lock comparison; `scripts/integrations-runtime-build.py`]

Repository URL and maintainer identities are unchanged in the two registry manifests. Neither server version has a preinstall/install/postinstall lifecycle script. The unchanged optional `keytar@7.9.0` is the only consumer lock entry marked with an install script. The product uses `npm ci --ignore-scripts`, retains applicable optional package source in the inventory and explicitly sets `MS365_MCP_USE_KEYTAR=false`; do not enable its native binding/download as part of this bump. Azure identity/key-vault optional dependencies are unchanged. [S1; `scripts/build-profile-runtime.sh`, `scripts/integrations-runtime-build.py`, `internal/daemon/integrations/microsoft_linux.go`]

Both releases have npm registry signatures and SLSA-v1 provenance metadata. Candidate provenance names `.github/workflows/release.yml` in the same upstream repository and commit **`cd95de6b2171bdd70419b2883906b27157e11e3a`**, matching npm `gitHead` and tag `v0.200.0`. Its subject SHA-512 matches the fetched tarball; both old and new tarball integrity values were independently recomputed. On the candidate scratch installation, **`npm audit signatures` passed: 190 verified registry signatures and 17 verified attestations**. This verifies publication evidence, not absence of vulnerabilities or malicious upstream source. Upstream also narrowed its build workflow token to `contents: read`; the release workflow has no diff in this range. [S1, S3, S5; executed signature audit]

### Both archive targets and size

The same architecture-neutral JavaScript/data tarball serves linux-amd64 and linux-arm64; there is no new native module or per-target download. Existing Node/native-tool artifacts remain target-specific and unchanged. Keytar remains inert as above. Measured npm tarball sizes are **434,795 → 446,724 bytes** (+11,929); registry unpacked sizes are **2,318,698 → 2,392,002 bytes** (+73,304), with **108 → 110 files**. These are package sizes, not final archive deltas: generated inventories, JSON patch serialization and gzip compression affect the final archives. Both integrations archives must be rebuilt on their native architecture and measured independently. No arm64 execution or complete archive build was performed here. [S1; fetched tarballs; `docs/operations.md`, runtime-build section]

## 2. What the bump must change and prove

### Mechanical changes

1. Raise `runtime/profiles/integrations/package.json` to 0.200.0; regenerate its `package-lock.json` with scripts disabled, preserving unrelated resolutions. Expected candidate integrity is `sha512-c1ny29Y6SBYBwoz5JcVSsJwzj6A75BUKz4RY7fPQY+bNV2QgD4voQVj9P//g1VaZmJ0jhmdQ/AnB6FVvhfJ8PQ==`.
2. Raise `runtime/profiles/integrations/ms-365-mcp-server-scopes.json`'s version. **Keep all 16 scope rewrites.** Every `from` value still exactly matches the candidate's published `dist/endpoints.json`; invoking the real `patch_ms365_scopes` function with only the version updated succeeded. A pin-only edit without this version edit intentionally fails the builder. Do not remove the file-write/search scope corrections or replace them with new upstream account ceilings.
3. Update the exact package-version expectation in `scripts/test-integrations-runtime.py`. There is no separate 0.191.0 Microsoft version constant in the host release verifier: `release_closure_linux.go` checks npm component versions against the shipped lock, while `integrations_linux.go` requires the tool paths/closure.
4. Rebuild and reseal integrations for both targets. The builder regenerates component/file SHA-256 records, package licence references, `artifact.json`, and archive digest/size; the manifest writer regenerates `release.json`. Do not reuse the previous integrations archive.

**Not changed by this component bump:** integrations `artifact-lock.json` Node/native-tool SHA-256s; core npm lock and archives (unless another change requires them); `runtime/core/browser-lock.json`; browser/web npm lock; Rust crate/source/licence records; Go-binary third-party notices; Ubuntu requirements; core agent-tool/web-search version constants. The Microsoft package is digest-locked in npm, not as another native artifact-lock entry. Retained npm licence files and Node notices are inventoried anew by the builder; no hand-authored replacement notice is needed. There is no Microsoft source patch besides the scope metadata patch in this build. [Product sources: `scripts/build-profile-runtime.sh`, `scripts/integrations-runtime-build.py`, `scripts/profile-runtime-build.py`, `scripts/test-integrations-runtime.py`, `internal/host/release_closure_linux.go`, `runtime/core/AGENTS.md`]

### Evidence obtained and required follow-through

Executed without changing repository build inputs:

- Candidate lock-only resolution and `npm ci --ignore-scripts`: passed; only the two expected lock records changed.
- Tarball SHA-512 comparison, unchanged LICENSE comparison, registry signature/provenance checks above: passed.
- All 16 scope-patch preimages and actual patch function against candidate published bytes: passed.
- `node microsoft-native.test.mjs` with copied synthetic fixtures and product adapter, rerun using the locked Node 22.23.5: passed.
- `OH_TEST_MICROSOFT_RUNTIME=<scratch runtime> go test -count=1 ./internal/daemon/integrations -run '^TestMicrosoftMCPToolsPinnedServer$'` with candidate package, carried scope patch and locked Node: passed. This exercises tool availability, grant restrictions, file-write adapters and area/preset coverage, not just package import.
- `python3 scripts/test-profile-runtime-build.py`: passed all 16 tests against unchanged product scripts.
- Report validation: `python3 scripts/validate-project-view.py` and `git diff --check` passed.

The scratch runtime is an npm installation plus test wrappers, **not a sealed release artifact**. For the actual bump, repeat these checks on built payloads, run `scripts/test-integrations-runtime.py BUILD CORE_RUNTIME`, the focused `internal/host` release-closure/integrations tests, and `TestMicrosoftSingleGrantNativeRuntime` with the pinned rclone fixture as documented in TESTING.md. Build both native targets and run `runtime-release manifest`/`verify` over complete matching core+integrations artifacts. The synthetic grant test does not establish real Microsoft consent, guest policy, mapped-user isolation or browser send approval; this research makes none of those claims. [Product sources: `TESTING.md`, integration qualification section; `docs/operations.md`, runtime-build section]

## 3. Product features touched

- **Microsoft connection, renewal and account pinning:** `runtime/profiles/integrations/microsoft-native.mjs`, `microsoft-native-cli.mjs`; `internal/daemon/integrations/microsoft_linux.go`, `microsoft_server_linux.go` and reconnect/native tests. These directly use AuthManager, encrypted native caches, selected-account state and the scope-limited stdio server.
- **Mail, calendars, contacts, OneDrive/SharePoint and Teams agent tools:** the explicit tool groups in `microsoft_linux.go`, account registration/binding in `microsoft_server_linux.go`, and area routing/lifecycle in `internal/msmcp/{areas.go,mux_linux.go,client_linux.go}`. Mail pagination/draft output and file-write fixes reach already enabled tools. The MCP relay remains the result transport and approval boundary; upstream MCP Apps is not switched on.
- **Installation and runtime verification:** `scripts/build-profile-runtime.sh`, `integrations-runtime-build.py`, `internal/host/integrations_linux.go` and `release_closure_linux.go`. No browser contract/schema change follows from this pin.

These code paths, not the upstream broad presets, determine what the product exposes.

## 4. New capabilities: proposals, not bump scope

| Upstream capability | What Habitat would need beyond the bump |
| --- | --- |
| Search all mail folders, paginate cleaned mail, select compact draft fields | Already-enabled tools gain these automatically. Optional agent guidance/examples could teach continuation and how to fetch a complete draft; no new permission or result parser is needed. |
| Conditional drive writes using If-Match | Already-enabled write tools gain the optional argument. A separate proposal could make agents read an ETag and handle precondition failures before overwriting; do not silently turn this into a new write policy. |
| Shared secondary calendars: `list-shared-calendars`, `get-shared-specific-calendar-view` | Explicit allowlist and area additions, review of shared-calendar consent scopes, read-only refusal/availability tests and account ownership guidance. These new `work` tools are currently excluded. |
| SharePoint document-library list metadata and items; new content-type/site-column readers | Review and add specific names to file tools/areas, reconcile their Sites scope alternatives with product grants, add schema/permission tests and document the optional non-indexed-query behavior. None is automatically enabled. |
| `--strict-params` | Deliberate compatibility decision plus invocation and negative tests; it changes permissive unknown-parameter handling into refusal. |
| `--default-timezone` | A defined source for the person's timezone and explicit propagation into the sanitized server environment/arguments, with per-call override tests. Do not infer it from server location. |
| `--account-allowed-scopes` | No immediate need: Habitat isolates account bindings and already passes their grant ceilings. Adoption would need a reason to change that model and tests proving no widening; it is not a substitute for Unix-user isolation. |
| Improved attachment review in upstream MCP Apps | A separate host-side MCP Apps resource/UI integration and security/approval design. Enabling the upstream flag alone does not give Habitat this UI. |

Sources: [S3, S4], together with the explicit product tool list and `internal/msmcp/areas.go`. Recommend taking the mechanical bump first; proposals remain separate work and are not filed or enabled here.

## Sources

Registry metadata, release notes, tagged source/diff and published tarballs were fetched directly with bounded network calls. The browser search tool could not retrieve the registry/compare pages; direct fetch and Git succeeded.

- **S1:** npm complete package metadata, including per-version manifests, timestamps, tarball integrity and dist-tags: <https://registry.npmjs.org/@softeria%2fms-365-mcp-server>.
- **S2:** candidate package and release: <https://www.npmjs.com/package/@softeria/ms-365-mcp-server/v/0.200.0>; <https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.200.0>.
- **S3:** complete reviewed source comparison: <https://github.com/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.200.0>. In particular `package.json`, `package-lock.json`, `src/auth.ts`, `src/cli.ts`, `src/startup-pinning.ts`, `src/graph-tools.ts`, `src/endpoints.json`, `src/lib/attachment-upload.ts`, and their tests. Published `dist` files were checked separately from source.
- **S4:** upstream release history covering the intermediate releases: <https://api.github.com/repos/Softeria/ms-365-mcp-server/releases?per_page=15>. Relevant changes: #855/#858 path handling, #857 conditional writes, #859 library lists, #864 upload completion, #865 generation pins, #866 proxy startup, #867 draft attachments, #868 strict parameters, #869 mail search, #871 timezone, #872 descriptions, #873 account ceilings, #878 mail pagination, #879 shared calendars and #880 draft projection.
- **S5:** candidate attestation bundle: <https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.200.0>; registry verification keys: <https://registry.npmjs.org/-/npm/v1/keys>.

Product facts refer to the repository paths named above at the inspected commit. This report changes no pin, lock, configuration or feature.
